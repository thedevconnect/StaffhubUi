import { Component, OnInit, ChangeDetectionStrategy, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { SelectModule } from 'primeng/select';
import { ButtonModule } from 'primeng/button';
import { ToastModule } from 'primeng/toast';
import { BreadcrumbModule } from 'primeng/breadcrumb';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { MessageService, ConfirmationService } from 'primeng/api';
import { EmployeeManagementService } from '../../../shared/services/employee-management.service';
import { AttendanceService, AttendanceRecord } from '../../../shared/services/attendance.service';
import { formatLocalTime } from '../../../shared/utils/date-utils';

export interface Employee {
  id: string;
  name: string;
  displayName: string;
  role: string;
  department: string;
}

export interface CalendarDay {
  date: number | null;
  status: string;
  colorClass: string;
  swipeInTime?: string | null;
  swipeOutTime?: string | null;
}

@Component({
  selector: 'app-emp-monthly-calendar',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    SelectModule,
    ButtonModule,
    ToastModule,
    BreadcrumbModule,
    ConfirmDialogModule
  ],
  providers: [MessageService, ConfirmationService],
  templateUrl: './emp-monthly-calendar.html',
  styleUrl: './emp-monthly-calendar.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class EmpMonthlyCalendar implements OnInit {
  breadcrumbItems: any[] = [
    { label: 'HR Administration', icon: 'pi pi-home', routerLink: '/hradmin' },
    { label: 'Employee Attendance Calendar', icon: 'pi pi-calendar', routerLink: '/hradmin/employee-calendar' },
  ];
  isLoading = false;

  employees: Employee[] = [];
  selectedEmployee!: Employee;
  currentDate = new Date();
  weekDays = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
  calendarDays: CalendarDay[] = [];

  constructor(
    private readonly messageService: MessageService,
    private readonly employeeManagementService: EmployeeManagementService,
    private readonly attendanceService: AttendanceService,
    private readonly cdr: ChangeDetectorRef
  ) { }

  ngOnInit(): void {
    this.loadEmployees();
  }

  loadEmployees(): void {
    this.employeeManagementService.getEmployees().subscribe({
      next: (data) => {
        if (data && data.length > 0) {
          this.employees = data.map(emp => ({
            id: String(emp.id),
            name: emp.fullName,
            displayName: `${emp.fullName} - ${emp.employeeCode || emp.id}`,
            role: emp.designation || 'Staff',
            department: emp.department || 'Operations',
            joining_date: (emp as any).joining_date,
            date_of_joining: (emp as any).date_of_joining,
            doj: (emp as any).doj,
            created_at: (emp as any).created_at
          }));
          this.selectedEmployee = this.employees[0];
          this.generateCalendar();
        } else {
          this.messageService.add({
            severity: 'warn',
            summary: 'No Employees',
            detail: 'No employees found for this company. Please add employees first.'
          });
        }
        this.cdr.markForCheck();
      },
      error: (err) => {
        this.messageService.add({
          severity: 'error',
          summary: 'Error',
          detail: 'Failed to fetch employee list from server.'
        });
        this.cdr.markForCheck();
      }
    });
  }

  onRefresh(): void {
    this.isLoading = true;
    this.employeeManagementService.getEmployees().subscribe({
      next: (data) => {
        this.isLoading = false;
        if (data && data.length > 0) {
          this.employees = data.map(emp => ({
            id: String(emp.id),
            name: emp.fullName,
            displayName: `${emp.fullName} - ${emp.employeeCode || emp.id}`,
            role: emp.designation || 'Staff',
            department: emp.department || 'Operations',
            joining_date: (emp as any).joining_date,
            date_of_joining: (emp as any).date_of_joining,
            doj: (emp as any).doj,
            created_at: (emp as any).created_at
          }));
          // Keep current selected if still exists, else pick first
          const found = this.employees.find(e => e.id === this.selectedEmployee?.id);
          if (found) {
            this.selectedEmployee = found;
          } else {
            this.selectedEmployee = this.employees[0];
          }
          this.generateCalendar();
        }
        this.messageService.add({
          severity: 'success',
          summary: 'Synchronized',
          detail: 'Employee calendar successfully synchronized.'
        });
        this.cdr.markForCheck();
      },
      error: (err) => {
        this.isLoading = false;
        this.messageService.add({
          severity: 'error',
          summary: 'Error',
          detail: 'Failed to refresh employee list.'
        });
        this.cdr.markForCheck();
      }
    });
  }

  get monthName(): string {
    return this.currentDate.toLocaleString('default', { month: 'long', year: 'numeric' });
  }

  onEmployeeChange(): void {
    this.generateCalendar();
  }

  prevMonth(): void {
    this.currentDate = new Date(this.currentDate.getFullYear(), this.currentDate.getMonth() - 1, 1);
    this.generateCalendar();
  }

  nextMonth(): void {
    this.currentDate = new Date(this.currentDate.getFullYear(), this.currentDate.getMonth() + 1, 1);
    this.generateCalendar();
  }

  generateCalendar(): void {
    if (!this.selectedEmployee) return;

    this.isLoading = true;
    this.attendanceService.getEmployeeHistory(this.selectedEmployee.id).subscribe({
      next: (res) => {
        const history = res.data || [];
        const historyMap = new Map<string, any>();
        history.forEach(record => {
          if (record.attendance_date) {
            const dStr = typeof record.attendance_date === 'string'
              ? record.attendance_date.split('T')[0]
              : new Date(record.attendance_date).toISOString().split('T')[0];
            historyMap.set(dStr, record);
          }
        });

        this.buildCalendarGrid(historyMap);
        this.isLoading = false;
        this.cdr.markForCheck();
      },
      error: (err) => {
        this.isLoading = false;
        this.messageService.add({ severity: 'error', summary: 'Error', detail: 'Failed to fetch attendance history.' });
        this.buildCalendarGrid(new Map());
        this.cdr.markForCheck();
      }
    });
  }

  buildCalendarGrid(historyMap: Map<string, any>): void {
    const year = this.currentDate.getFullYear();
    const month = this.currentDate.getMonth();

    const firstDayIndex = new Date(year, month, 1).getDay(); // Sunday is 0
    const totalDays = new Date(year, month + 1, 0).getDate();

    // Map Sunday=0, Monday=1, ... to Monday=0, Tuesday=1, ... Sunday=6
    const adjustedStart = firstDayIndex === 0 ? 6 : firstDayIndex - 1;

    const gridDays: CalendarDay[] = [];

    // Empty spaces for previous month's days
    for (let i = 0; i < adjustedStart; i++) {
      gridDays.push({ date: null, status: '', colorClass: '' });
    }

    const today = new Date();
    today.setHours(0, 0, 0, 0);

    // Days of current month
    for (let day = 1; day <= totalDays; day++) {
      let status = '';
      let colorClass = '';
      let swipeInTime: string | null = null;
      let swipeOutTime: string | null = null;

      const dateObj = new Date(year, month, day);
      const yyyy = dateObj.getFullYear();
      const mm = String(dateObj.getMonth() + 1).padStart(2, '0');
      const dd = String(dateObj.getDate()).padStart(2, '0');
      const dateStr = `${yyyy}-${mm}-${dd}`;

      const record = historyMap.get(dateStr);

      if (dateObj <= today) {
        const isSunday = dateObj.getDay() === 0;

        const rawJoining = (this.selectedEmployee as any)?.joining_date || (this.selectedEmployee as any)?.date_of_joining || (this.selectedEmployee as any)?.doj || (this.selectedEmployee as any)?.created_at;
        let isBeforeJoining = false;
        if (rawJoining) {
          try {
            const doj = new Date(rawJoining);
            doj.setHours(0, 0, 0, 0);
            const targetDate = new Date(dateObj);
            targetDate.setHours(0, 0, 0, 0);
            if (targetDate < doj) {
              isBeforeJoining = true;
            }
          } catch (e) { }
        }

        if (isBeforeJoining) {
          status = '-';
          colorClass = 'bg-slate-50 text-slate-400 border-slate-200';
        } else if (record) {
          const rawSt = String(record.attendance_status || '').toUpperCase();
          if (record.is_regularized || rawSt === 'REGULARIZED' || rawSt === 'RG') {
            status = 'RG';
            colorClass = 'bg-teal-50 text-teal-700 border-teal-200';
          } else if (rawSt === 'ON_LEAVE' || rawSt === 'LEAVE' || record.is_approved_leave) {
            status = record.leave_code || 'L';
            colorClass = status === 'LOP' || status === 'LWP'
              ? 'bg-orange-50 text-orange-700 border-orange-200'
              : 'bg-indigo-50 text-indigo-700 border-indigo-200';
          } else if (rawSt === 'HALF_DAY') {
            status = record.leave_code || 'HD';
            colorClass = 'bg-amber-50 text-amber-700 border-amber-200';
          } else if (rawSt === 'ABSENT') {
            status = 'A';
            colorClass = 'bg-rose-50 text-rose-700 border-rose-200';
          } else if (rawSt === 'HOLIDAY') {
            status = 'H';
            colorClass = 'bg-sky-50 text-sky-700 border-sky-200';
          } else if (rawSt === 'WEEKLY_OFF' || rawSt === 'WO') {
            status = 'WO';
            colorClass = 'bg-slate-50 text-slate-400 border-slate-200';
          } else {
            status = 'P';
            colorClass = 'bg-emerald-50 text-emerald-700 border-emerald-200';
          }

          swipeInTime = record.swipe_in ? formatLocalTime(record.swipe_in) : null;
          swipeOutTime = record.swipe_out ? formatLocalTime(record.swipe_out) : null;
        } else if (isSunday) {
          status = 'WO'; // Weekly Off (Sunday only)
          colorClass = 'bg-slate-50 text-slate-400 border-slate-200';
        } else {
          status = 'A'; // Absent
          colorClass = 'bg-rose-50 text-rose-700 border-rose-200';
        }
      }

      gridDays.push({
        date: day,
        status: status,
        colorClass: colorClass,
        swipeInTime: swipeInTime,
        swipeOutTime: swipeOutTime
      });
    }

    this.calendarDays = gridDays;
    this.cdr.markForCheck();
  }

  // Summary counts for attendance
  getSummaryCount(status: string): number {
    return this.calendarDays.filter(d => d.date !== null && d.status === status).length;
  }
}
