import { Component, OnInit, inject, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { forkJoin, of } from 'rxjs';
import { catchError } from 'rxjs/operators';
import { ToastModule } from 'primeng/toast';
import { MessageService } from 'primeng/api';
import { BreadcrumbModule } from 'primeng/breadcrumb';
import { ButtonModule } from 'primeng/button';
import { DatePickerModule } from 'primeng/datepicker';
import { TableColumn, TableTemplate } from '../../../shared/ui/table-template/table-template';
import { AttendanceService } from '../../../shared/services/attendance.service';
import { EmployeeManagementService } from '../../../shared/services/employee-management.service';
import { LeaveService } from '../../../shared/services/leave.service';
import { ShortLeaveService } from '../../../shared/services/short-leave.service';

@Component({
  selector: 'app-reportings-attendance',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    RouterLink,
    ToastModule,
    BreadcrumbModule,
    ButtonModule,
    DatePickerModule,
    TableTemplate
  ],
  providers: [MessageService],
  templateUrl: './reportings-attendance.html',
  styleUrl: './reportings-attendance.scss',
})
export class ReportingsAttendance implements OnInit {
  breadcrumbItems: any[] = [
    { label: 'Employee Self Service', routerLink: '/ess' },
    { label: 'My Team Attendance' }
  ];

  private readonly attendanceService = inject(AttendanceService);
  private readonly employeeService = inject(EmployeeManagementService);
  private readonly leaveService = inject(LeaveService);
  private readonly shortLeaveService = inject(ShortLeaveService);
  private readonly messageService = inject(MessageService);
  private readonly cdr = inject(ChangeDetectorRef);
  private readonly router = inject(Router);
  Math = Math;

  isLoading = false;
  hasReportees: boolean | null = null;
  viewMode: 'cards' | 'table' = 'cards';
  searchText = '';

  selectedDate: Date = new Date();
  formattedSelectedDate: string = this.formatDate(new Date());

  pendingCounts = {
    leaves: 0,
    shortLeaves: 0,
    regularizations: 0
  };

  get isTodaySelected(): boolean {
    return this.formattedSelectedDate === this.formatDate(new Date());
  }

  formatDate(d: Date): string {
    if (!d) return '';
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  }

  rawTeamAttendance: any[] = [];
  filteredTeamAttendance: any[] = [];

  metrics = {
    total: 0,
    present: 0,
    notSwiped: 0,
    onLeave: 0,
    lateComing: 0
  };

  activeTab = 'All';
  statusTabs = [
    { label: 'All Reportees', value: 'All', icon: 'pi pi-users' },
    { label: 'Present', value: 'PRESENT', icon: 'pi pi-check-circle' },
    { label: 'Not Swiped', value: 'NOT_SWIPED', icon: 'pi pi-exclamation-circle' },
    { label: 'On Leave', value: 'ON_LEAVE', icon: 'pi pi-calendar' },
    { label: 'Late Coming', value: 'LATE', icon: 'pi pi-clock' }
  ];

  columns: TableColumn[] = [
    { key: 'employee_code', header: 'Emp Code', isSortable: true },
    { key: 'employee_name', header: 'Employee Name', isSortable: true },
    { key: 'department', header: 'Department', isSortable: true },
    { key: 'designation', header: 'Designation' },
    { key: 'swipe_in', header: 'Swipe In', pipe: 'date', pipeArgs: 'hh:mm:ss a', isSortable: true },
    { key: 'swipe_out', header: 'Swipe Out', pipe: 'date', pipeArgs: 'hh:mm:ss a', isSortable: true },
    { key: 'total_time', header: 'Total Work Time' },
    { key: 'swipe_in_address', header: 'Location / Device' },
    { key: 'attendance_status', header: 'Status' },
    { key: 'actions', header: 'Actions' }
  ];

  ngOnInit(): void {
          this.loadTeamOverview();
        }

  loadTeamOverview(): void {
          this.isLoading = true;
          forkJoin({
            team: this.employeeService.getMyTeam().pipe(catchError(() => of(null))),
            attendance: this.attendanceService.getTeamReportingsAttendance(this.formattedSelectedDate).pipe(catchError(() => of(null))),
            leaves: this.leaveService.getTeamLeaves().pipe(catchError(() => of(null))),
            shortLeaves: this.shortLeaveService.getTeamShortLeaves().pipe(catchError(() => of(null))),
            regs: this.attendanceService.getTeamRegularizations(1, 100, 'Pending').pipe(catchError(() => of(null)))
          }).subscribe({
            next: ({ team, attendance, leaves, shortLeaves, regs }) => {
              const directCount = Number(team?.directReporteesCount ?? (Array.isArray(team?.data) ? team.data.length : 0));
              this.rawTeamAttendance = Array.isArray(attendance?.data) ? attendance.data : [];
              this.hasReportees = directCount > 0 || this.rawTeamAttendance.length > 0;

              const leaveRows = Array.isArray(leaves?.data) ? leaves.data : [];
              const slRows = Array.isArray(shortLeaves?.data) ? shortLeaves.data : [];
              const regRows = Array.isArray(regs?.data) ? regs.data : [];

              this.pendingCounts = {
                leaves: leaveRows.filter((l: any) => String(l.status || '').toUpperCase() === 'PENDING').length,
                shortLeaves: slRows.filter((s: any) => String(s.status || '').toUpperCase() === 'PENDING').length,
                regularizations: regRows.filter((r: any) => String(r.status || 'Pending').toUpperCase() === 'PENDING').length
              };

              this.calculateMetrics();
              this.applyTabFilter();
              this.isLoading = false;
              this.cdr.detectChanges();
            },
            error: () => {
              this.isLoading = false;
              this.messageService.add({ severity: 'error', summary: 'Error', detail: 'Failed to load team overview' });
              this.cdr.detectChanges();
            }
          });
        }

          loadTeamAttendance(): void {
            this.isLoading = true;
            this.attendanceService.getTeamReportingsAttendance(this.formattedSelectedDate).subscribe({
              next: (res: any) => {
                this.rawTeamAttendance = res?.data || [];
                this.calculateMetrics();
                this.applyTabFilter();
                this.isLoading = false;
                this.cdr.detectChanges();
              },
              error: () => {
                this.isLoading = false;
                this.messageService.add({ severity: 'error', summary: 'Error', detail: 'Failed to load team reportings attendance' });
                this.cdr.detectChanges();
              }
            });
          }

          onDateChange(): void {
            if(!this.selectedDate) {
      this.selectedDate = new Date();
    }
    this.formattedSelectedDate = this.formatDate(new Date(this.selectedDate));
    this.loadTeamAttendance();
  }

  resetToToday(): void {
    this.selectedDate = new Date();
    this.formattedSelectedDate = this.formatDate(this.selectedDate);
    this.loadTeamAttendance();
  }

  onTabChange(tabValue: string): void {
    this.activeTab = tabValue;
    this.applyTabFilter();
  }

    onSearchChange(): void {
      this.applyTabFilter();
    }

    calculateMetrics(): void {
      let present = 0;
      let notSwiped = 0;
      let onLeave = 0;
      let late = 0;

      this.rawTeamAttendance.forEach(item => {
        const st = (item.attendance_status || '').toUpperCase();
        if (st === 'PRESENT' || st === 'HALF_DAY') {
          present++;
        } else if (st === 'ON_LEAVE' || st === 'SHORT_LEAVE') {
          onLeave++;
        } else {
          notSwiped++;
        }
        if (item.late_coming === 'Yes') {
          late++;
        }
      });

      this.metrics = {
        total: this.rawTeamAttendance.length,
        present,
        notSwiped,
        onLeave,
        lateComing: late
      };
    }

    applyTabFilter(): void {
      let list = [...this.rawTeamAttendance];

      if (this.activeTab === 'PRESENT') {
        list = list.filter(i => ['PRESENT', 'HALF_DAY'].includes((i.attendance_status || '').toUpperCase()));
      } else if (this.activeTab === 'NOT_SWIPED') {
        list = list.filter(i => ['NOT_SWIPED', 'ABSENT'].includes((i.attendance_status || '').toUpperCase()));
      } else if (this.activeTab === 'ON_LEAVE') {
        list = list.filter(i => ['ON_LEAVE', 'SHORT_LEAVE'].includes((i.attendance_status || '').toUpperCase()));
      } else if (this.activeTab === 'LATE') {
        list = list.filter(i => i.late_coming === 'Yes');
      }

      const q = this.searchText.trim().toLowerCase();
      if (q) {
        list = list.filter(i =>
          (i.employee_name || '').toLowerCase().includes(q) ||
          (i.employee_code || '').toLowerCase().includes(q) ||
          (i.department || '').toLowerCase().includes(q) ||
          (i.designation || '').toLowerCase().includes(q)
        );
      }

      this.filteredTeamAttendance = list;
    }

    openRegularizeForMember(item: any): void {
      this.router.navigate(['/ess/team-regularizations'], {
        queryParams: {
          employeeId: item.user_id,
          date: this.formattedSelectedDate
        }
      });
    }

    getInitials(name ?: string): string {
      if (!name) return 'E';
      return name
        .split(' ')
        .filter(Boolean)
        .slice(0, 2)
        .map(p => p[0].toUpperCase())
        .join('');
    }

    formatDuration(mins ?: number | null): string {
      if (!mins || mins <= 0) return '0h 0m';
      return `${Math.floor(mins / 60)}h ${mins % 60}m`;
    }

    getShiftProgress(mins ?: number | null): number {
      if (!mins || mins <= 0) return 0;
      return Math.min(100, Math.round((mins / 540) * 100));
    }

    onRefresh(): void {
      this.loadTeamOverview();
      this.messageService.add({ severity: 'success', summary: 'Refreshed', detail: 'Team overview synchronized' });
    }
  }
