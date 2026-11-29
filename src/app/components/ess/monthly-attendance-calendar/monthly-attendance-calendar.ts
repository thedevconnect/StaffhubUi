import { ChangeDetectionStrategy, Component, OnInit, signal } from '@angular/core';
import { CardModule } from 'primeng/card';
import { CommonModule } from '@angular/common';
import { AppBreadcrumb } from '../../../shared/ui/breadcrumb/breadcrumb';
import { PopoverModule } from 'primeng/popover';
import { AttendanceService } from '../../../shared/services/attendance.service';
import { LeaveService, LeaveRequest } from '../../../shared/services/leave.service';
import { MonthlyAttendanceService } from '../../../shared/services/monthly-attendance.service';
import { AuthService } from '../../../shared/services/services/auth.service';
import { formatLocalTime } from '../../../shared/utils/date-utils';
import {
  toLocalYmd,
  isApprovedStatus,
  isPendingStatus,
  isDateInLeaveRange,
  getLeaveBadgeCode
} from '../../../shared/utils/attendance-display.utils';
import { forkJoin, of } from 'rxjs';
import { catchError } from 'rxjs/operators';

@Component({
  selector: 'app-monthly-attendance-calendar',
  standalone: true,
  imports: [CommonModule, CardModule, AppBreadcrumb, PopoverModule],
  templateUrl: './monthly-attendance-calendar.html',
  styleUrl: './monthly-attendance-calendar.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MonthlyAttendanceCalendar implements OnInit {
  breadcrumbItems: any[] = [
    { label: 'Employee Self Service', icon: 'pi pi-home', routerLink: '/ess' },
    { label: 'Monthly Attendance Calendar', icon: 'pi pi-calendar', routerLink: '/ess/monthly-attendance-calendar' }
  ];
  daysOfWeek = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

  currentDate = new Date();

  monthYearString = signal<string>('');
  calendarDays = signal<any[]>([]);
  selectedDay = signal<any>(null);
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

  constructor(
    private readonly attendanceService: AttendanceService,
    private readonly leaveService: LeaveService,
    private readonly monthlyService: MonthlyAttendanceService,
    private readonly authService: AuthService
  ) { }

  ngOnInit() {
    this.generateCalendar();
    this.loadData();
  }

  private formatTime(dateStr: string | null): string {
    return formatLocalTime(dateStr);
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
          colorClass = 'bg-slate-500 text-white';
        }
      }

      daysArray.push({
        dayNum: i,
        dateString: dateString,
        type: type,
        colorClass: colorClass
      });
    }
    this.calendarDays.set(daysArray);
  }

  loadData() {
    const year = this.currentDate.getFullYear();
    const month = this.currentDate.getMonth() + 1;
    const now = new Date();
    const isFutureMonth = year > now.getFullYear() || (year === now.getFullYear() && month > now.getMonth() + 1);
    const userId = this.authService.user()?.id;

    forkJoin({
      attendance: this.attendanceService.getHistory().pipe(catchError(() => of({ success: true, data: [] }))),
      leaves: this.leaveService.getLeaves(true).pipe(catchError(() => of({ success: true, data: [] }))),
      regularizations: this.attendanceService.getMyRegularizations().pipe(catchError(() => of({ success: true, data: [] }))),
      shortLeaves: this.leaveService.getShortLeaves().pipe(catchError(() => of({ success: true, data: [] }))),
      holidays: this.attendanceService.getHolidays(1, 100).pipe(catchError(() => of({ success: true, data: [] }))),
      monthly: !isFutureMonth && userId
        ? this.monthlyService.createMonthlyAttendance(month, year, userId).pipe(catchError(() => of(null)))
        : of(null)
    }).subscribe({
      next: ({ attendance, leaves, regularizations, shortLeaves, holidays, monthly }: any) => {
        const records: any[] = attendance?.success && Array.isArray(attendance.data) ? attendance.data : [];
        const leaveRecords: LeaveRequest[] = leaves?.success && Array.isArray(leaves.data) ? leaves.data : [];
        const regRecords: any[] = regularizations?.success && Array.isArray(regularizations.data) ? regularizations.data : [];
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
          const isSunday = new Date(`${day.dateString}T12:00:00`).getDay() === 0;

          if (dayRecords.length > 0) {
            const firstRecord = dayRecords[dayRecords.length - 1];
            const lastRecord = dayRecords[0];
            const recordsToShow = firstRecord.id === lastRecord.id ? [firstRecord] : [firstRecord, lastRecord];

            day.records = recordsToShow.map((r: any) => ({
              ...r,
              formattedSwipeIn: this.formatTime(r.swipe_in),
              formattedSwipeOut: this.formatTime(r.swipe_out)
            }));

            const totalMins = dayRecords.reduce((sum: number, r: any) => sum + (Number(r.total_work_minutes) || 0), 0);
            day.totalTime = totalMins > 0 ? `${Math.floor(totalMins / 60)}h ${totalMins % 60}m` : '-';
            day.swipeIn = this.formatTime(firstRecord.swipe_in);
            day.swipeOut = lastRecord.swipe_out ? this.formatTime(lastRecord.swipe_out) : '-';

            const status = String(firstRecord.attendance_status || '').toUpperCase();
            if (isApprovedStatus(dayReg?.status) || status === 'REGULARIZED' || status === 'RG' || firstRecord.is_regularized) {
              day.type = 'RG';
              day.colorClass = 'bg-teal-600 text-white';
              day.approvalBadge = dayReg?.correction_type || firstRecord.correction_type || 'Regularized';
              if (dayReg?.checkIn || dayReg?.check_in) day.swipeIn = this.formatTime(dayReg.checkIn || dayReg.check_in);
              if (dayReg?.checkOut || dayReg?.check_out) day.swipeOut = this.formatTime(dayReg.checkOut || dayReg.check_out);
            } else if (dayLeave || status === 'ON_LEAVE' || status === 'LEAVE') {
              const code = dayLeave
                ? getLeaveBadgeCode(dayLeave.leave_type, dayLeave.session, dayLeave.start_date, dayLeave.end_date)
                : (firstRecord.leave_code || getLeaveBadgeCode(firstRecord.leave_type, firstRecord.leave_session) || 'L');
              day.type = code;
              day.colorClass = code === 'LOP' ? 'bg-orange-500 text-white' : 'bg-indigo-500 text-white';
              day.approvalBadge = dayLeave?.leave_type || firstRecord.leave_type || 'Approved Leave';
            } else if (status === 'HALF_DAY' || status === 'HALF DAY') {
              day.type = 'HD';
              day.colorClass = 'bg-amber-500 text-white';
            } else if (status === 'PRESENT') {
              day.type = 'P';
              day.colorClass = 'bg-emerald-500 text-white';
            } else if (dayHoliday || status === 'HOLIDAY') {
              day.type = 'H';
              day.colorClass = 'bg-sky-500 text-white';
            } else if (isSunday || status === 'WEEKLY_OFF' || status === 'WEEKOFF' || status === 'WEEKLY OFF') {
              day.type = 'WO';
              day.colorClass = 'bg-slate-500 text-white';
            } else if (dayReg && isPendingStatus(dayReg.status)) {
              day.type = 'RG*';
              day.colorClass = 'bg-amber-500 text-white';
              day.approvalBadge = 'Regularization Pending';
            } else if (status === 'ABSENT') {
              day.type = 'A';
              day.colorClass = 'bg-rose-500 text-white';
            } else if (!firstRecord.swipe_out || day.swipeOut === '-') {
              day.type = 'A';
              day.colorClass = 'bg-rose-500 text-white';
            } else {
              day.type = status.substring(0, 2);
              day.colorClass = 'bg-blue-500 text-white';
            }
          } else {
            const today = new Date();
            today.setHours(0, 0, 0, 0);
            const dayDate = new Date(`${day.dateString}T00:00:00`);
            const isPastOrToday = dayDate <= today;
            const joiningStr = localStorage.getItem('joiningDate');
            let isBeforeJoining = false;
            if (joiningStr) {
              const joiningDate = new Date(joiningStr);
              joiningDate.setHours(0, 0, 0, 0);
              if (dayDate < joiningDate) isBeforeJoining = true;
            }

            if (isBeforeJoining) {
              day.type = '-';
              day.colorClass = 'bg-slate-100 text-slate-400 border border-slate-200';
            } else if (isApprovedStatus(dayReg?.status)) {
              day.type = 'RG';
              day.colorClass = 'bg-teal-600 text-white';
              day.approvalBadge = dayReg.correction_type || 'Regularized';
              if (dayReg.checkIn || dayReg.check_in) day.swipeIn = this.formatTime(dayReg.checkIn || dayReg.check_in);
              if (dayReg.checkOut || dayReg.check_out) day.swipeOut = this.formatTime(dayReg.checkOut || dayReg.check_out);
            } else if (dayLeave) {
              const code = getLeaveBadgeCode(dayLeave.leave_type, dayLeave.session, dayLeave.start_date, dayLeave.end_date);
              day.type = code;
              day.colorClass = code === 'LOP' ? 'bg-orange-500 text-white' : 'bg-indigo-500 text-white';
              day.approvalBadge = dayLeave.leave_type;
            } else if (dayHoliday) {
              day.type = 'H';
              day.colorClass = 'bg-sky-500 text-white';
              day.approvalBadge = dayHoliday.holiday_name || dayHoliday.title || 'Holiday';
            } else if (isSunday) {
              day.type = 'WO';
              day.colorClass = 'bg-slate-500 text-white';
            } else if (dayReg && isPendingStatus(dayReg.status)) {
              day.type = 'RG*';
              day.colorClass = 'bg-amber-500 text-white';
              day.approvalBadge = 'Regularization Pending';
            } else if (isPastOrToday) {
              day.type = 'A';
              day.colorClass = 'bg-rose-500 text-white';
            }
          }

          if (dayShortLeave) {
            day.shortLeaveBadge = `2h SL (${dayShortLeave.session})`;
          }
          day.hasLeave = !!dayLeave;
          day.hasReg = !!dayReg;
          return day;
        });

        this.calendarDays.set(updatedDays);
        this.computeMonthSummary(updatedDays, monthly?.data?.summary);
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
    const computedPaidDays =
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
      paidDays: computedPaidDays
    });
  }

  selectDay(event: Event, item: any, op: any) {
    if (!item.dayNum || !item.records || item.records.length === 0) return;
    this.selectedDay.set(item);
    op.toggle(event);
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
