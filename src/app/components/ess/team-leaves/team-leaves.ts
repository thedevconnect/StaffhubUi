import { ChangeDetectionStrategy, ChangeDetectorRef, Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, FormGroup, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms';
import { Breadcrumb } from 'primeng/breadcrumb';
import { ButtonModule } from 'primeng/button';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { DatePickerModule } from 'primeng/datepicker';
import { DrawerModule } from 'primeng/drawer';
import { SelectModule } from 'primeng/select';
import { TagModule } from 'primeng/tag';
import { TextareaModule } from 'primeng/textarea';
import { ToastModule } from 'primeng/toast';
import { TooltipModule } from 'primeng/tooltip';
import { ConfirmationService, MessageService } from 'primeng/api';
import { EmployeeManagementService } from '../../../shared/services/employee-management.service';
import { LeaveService } from '../../../shared/services/leave.service';
import { ShortLeaveService, ShortLeaveRequest } from '../../../shared/services/short-leave.service';
import { NotificationService } from '../../../shared/services/notification.service';
import { TableColumn, TableTemplate } from '../../../shared/ui/table-template/table-template';

@Component({
  selector: 'app-team-leaves',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    ReactiveFormsModule,
    Breadcrumb,
    ButtonModule,
    DrawerModule,
    DatePickerModule,
    SelectModule,
    TagModule,
    TextareaModule,
    ToastModule,
    ConfirmDialogModule,
    TooltipModule,
    TableTemplate
  ],
  providers: [MessageService, ConfirmationService],
  templateUrl: './team-leaves.html',
  styleUrl: './team-leaves.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class TeamLeaves implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly leaveService = inject(LeaveService);
  private readonly shortLeaveService = inject(ShortLeaveService);
  private readonly employeeService = inject(EmployeeManagementService);
  private readonly notificationService = inject(NotificationService);
  private readonly messageService = inject(MessageService);
  private readonly confirmationService = inject(ConfirmationService);
  private readonly cdr = inject(ChangeDetectorRef);

  breadcrumbItems: any[] = [
    { label: 'My Team', icon: 'pi pi-users', routerLink: '/ess/reportings-attendance' },
    { label: 'Team Leave & Approvals', icon: 'pi pi-calendar' }
  ];

  // Top Section Mode
  activeSection: 'leaves' | 'shortLeaves' | 'balances' = 'leaves';

  // Team Data
  teamMembers: Array<{ label: string; value: number; employee: any }> = [];
  leaveRequests: any[] = [];
  shortLeaveRequests: ShortLeaveRequest[] = [];
  teamBalances: any[] = [];

  isLoadingLeaves = false;
  isLoadingShortLeaves = false;
  isLoadingBalances = false;

  // Leave Filter Tabs
  leaveActiveTab = 'Pending';
  leaveStatusTabs = [
    { label: 'Pending', value: 'Pending', icon: 'pi pi-clock' },
    { label: 'Approved', value: 'Approved', icon: 'pi pi-check-circle' },
    { label: 'Rejected', value: 'Rejected', icon: 'pi pi-times-circle' },
    { label: 'All', value: 'All', icon: 'pi pi-list' }
  ];

  shortLeaveActiveTab = 'Pending';
  shortLeaveTabs = [
    { label: 'Pending', value: 'PENDING', icon: 'pi pi-clock' },
    { label: 'Approved', value: 'APPROVED', icon: 'pi pi-check-circle' },
    { label: 'Rejected', value: 'REJECTED', icon: 'pi pi-times-circle' },
    { label: 'All', value: 'All', icon: 'pi pi-list' }
  ];

  leaveColumns: TableColumn[] = [
    { key: 'employeeName', header: 'Employee' },
    { key: 'type', header: 'Leave Type' },
    { key: 'duration', header: 'Dates & Duration' },
    { key: 'reason', header: 'Reason' },
    { key: 'status', header: 'Status' },
    { key: 'actions', header: 'Actions' }
  ];

  shortLeaveColumns: TableColumn[] = [
    { key: 'employeeName', header: 'Employee' },
    { key: 'leaveDate', header: 'Date' },
    { key: 'session', header: 'Session' },
    { key: 'reason', header: 'Reason' },
    { key: 'status', header: 'Status' },
    { key: 'actions', header: 'Actions' }
  ];

  // Approve / Reject Modal
  showConfirmModal = false;
  selectedLeave: any = null;
  actionType: 'Approve' | 'Reject' | null = null;
  actionRemarks = '';

  // Details & History Drawer
  showDetailsDrawer = false;
  leaveHistory: any[] = [];
  isLoadingHistory = false;

  // Apply Leave for Team Member Drawer
  applyLeaveDrawerVisible = false;
  applyLeaveForm: FormGroup;
  selectedMemberBalance: any = null;
  isSubmittingLeave = false;

  leaveTypeOptions: Array<{ label: string; value: string; disabled?: boolean }> = [
    { label: 'Casual Leave', value: 'Casual Leave' },
    { label: 'Earned Leave', value: 'Earned Leave' },
    { label: 'Sick Leave', value: 'Sick Leave' },
    { label: 'Loss of Pay (LOP)', value: 'LOP' }
  ];

  private rebuildTeamLeaveTypeOptions(): void {
    const bal = this.selectedMemberBalance;
    const val = this.applyLeaveForm.getRawValue();
    let reqDays = 1;
    if (val.startDate && val.endDate) {
      const s = new Date(val.startDate);
      const e = new Date(val.endDate);
      s.setHours(0, 0, 0, 0);
      e.setHours(0, 0, 0, 0);
      const sess = String(val.session || 'Full Day').toLowerCase();
      if (s.getTime() === e.getTime() && (sess.includes('first') || sess.includes('second'))) {
        reqDays = 0.5;
      } else {
        reqDays = Math.max(1, Math.round((e.getTime() - s.getTime()) / 86400000) + 1);
      }
    }

    const avail = (bucket: any): number => {
      if (!bucket) return 0;
      return Math.max(0, Number(bucket.available ?? ((bucket.remaining || 0) - (bucket.pending || 0))));
    };

    const gender = (bal?.gender || '').toUpperCase();
    const cl = avail(bal?.casualLeave);
    const el = avail(bal?.earnedLeave);
    const sl = avail(bal?.sickLeave);
    const ml = avail(bal?.maternityLeave);
    const ptl = avail(bal?.paternityLeave);
    const pl = avail(bal?.parentalLeave);

    const opts: Array<{ label: string; value: string; disabled?: boolean }> = [
      { label: `Casual Leave (${cl} bal)`, value: 'Casual Leave', disabled: !!bal && (cl <= 0 || reqDays > cl) },
      { label: `Earned Leave (${el} bal)`, value: 'Earned Leave', disabled: !!bal && (el <= 0 || reqDays > el) },
      { label: `Sick Leave (${sl} bal)`, value: 'Sick Leave', disabled: !!bal && (sl <= 0 || reqDays > sl) }
    ];

    if (gender === 'FEMALE') {
      opts.push({ label: `Maternity Leave (${ml} bal)`, value: 'Maternity Leave', disabled: !!bal && (ml <= 0 || reqDays > ml) });
    } else if (gender === 'MALE') {
      opts.push({ label: `Paternity Leave (${ptl} bal)`, value: 'Paternity Leave', disabled: !!bal && (ptl <= 0 || reqDays > ptl) });
    } else if (gender === 'OTHER') {
      opts.push({ label: `Parental Leave (${pl} bal)`, value: 'Parental Leave', disabled: !!bal && (pl <= 0 || reqDays > pl) });
    }

    opts.push({ label: 'Loss of Pay (LOP)', value: 'LOP', disabled: false });
    this.leaveTypeOptions = opts;

    const curr = this.applyLeaveForm.get('leaveType')?.value;
    const currOpt = opts.find(o => o.value === curr);
    if (!currOpt || currOpt.disabled) {
      const firstValid = opts.find(o => !o.disabled);
      if (firstValid) {
        this.applyLeaveForm.patchValue({ leaveType: firstValid.value });
      }
    }
  }

  sessionOptions = [
    { label: 'Full Day', value: 'Full Day' },
    { label: 'First Half', value: 'First Half' },
    { label: 'Second Half', value: 'Second Half' }
  ];

  // Apply Short Leave for Team Member Drawer
  applyShortLeaveDrawerVisible = false;
  applyShortLeaveForm: FormGroup;
  isSubmittingShortLeave = false;

  shortSessionOptions = [
    { label: 'First Session (Morning - 2 Hours)', value: 'First Session' },
    { label: 'Second Session (Afternoon - 2 Hours)', value: 'Second Session' }
  ];

  constructor() {
    this.applyLeaveForm = this.fb.group({
      employeeId: [null, Validators.required],
      leaveType: ['Casual Leave', Validators.required],
      startDate: [new Date(), Validators.required],
      endDate: [new Date(), Validators.required],
      session: ['Full Day', Validators.required],
      reason: ['', [Validators.required, Validators.minLength(10), Validators.maxLength(200)]],
      autoApprove: [true],
      remarks: ['Applied & Approved by Reporting Manager']
    });

    this.applyShortLeaveForm = this.fb.group({
      employeeId: [null, Validators.required],
      leave_date: [new Date(), Validators.required],
      session: ['First Session', Validators.required],
      reason: ['', [Validators.required, Validators.minLength(5), Validators.maxLength(200)]],
      autoApprove: [true]
    });
  }

  ngOnInit(): void {
    this.loadMyTeam();
    this.loadTeamLeaves();
    this.loadTeamShortLeaves();
    this.loadTeamBalances();
  }

  get pendingLeavesCount(): number {
    return this.leaveRequests.filter(r => (r.status || '').toUpperCase() === 'PENDING').length;
  }

  get approvedLeavesCount(): number {
    return this.leaveRequests.filter(r => (r.status || '').toUpperCase() === 'APPROVED').length;
  }

  get pendingShortLeavesCount(): number {
    return this.shortLeaveRequests.filter(r => (r.status || '').toUpperCase() === 'PENDING').length;
  }

  get filteredLeaveRequests(): any[] {
    return this.leaveRequests.filter(req => {
      const s = (req.status || '').toUpperCase();
      if (this.leaveActiveTab === 'All') return true;
      if (this.leaveActiveTab === 'Pending') return s === 'PENDING';
      if (this.leaveActiveTab === 'Approved') return s === 'APPROVED';
      if (this.leaveActiveTab === 'Rejected') return s === 'REJECTED';
      return true;
    });
  }

  get filteredShortLeaveRequests(): ShortLeaveRequest[] {
    return this.shortLeaveRequests.filter(req => {
      if (this.shortLeaveActiveTab === 'All') return true;
      return (req.status || '').toUpperCase() === this.shortLeaveActiveTab.toUpperCase();
    });
  }

  loadMyTeam(): void {
    this.employeeService.getMyTeam().subscribe({
      next: (res) => {
        const list = res?.data || [];
        this.teamMembers = list.map(emp => ({
          label: `${emp.fullName || emp.full_name} (${emp.employeeCode || emp.emp_id || 'EMP'})`,
          value: Number(emp.id),
          employee: emp
        }));
        this.cdr.markForCheck();
      },
      error: () => {
        this.teamMembers = [];
        this.cdr.markForCheck();
      }
    });
  }

  loadTeamLeaves(): void {
    this.isLoadingLeaves = true;
    this.cdr.markForCheck();
    this.leaveService.getTeamLeaves().subscribe({
      next: (res: any) => {
        const rows = res?.data || [];
        this.leaveRequests = rows.map((l: any) => {
          const startStr = l.start_date ? String(l.start_date).substring(0, 10) : '';
          const endStr = l.end_date ? String(l.end_date).substring(0, 10) : '';
          let diffDays = 1;
          if (startStr && endStr) {
            const diff = Math.abs(new Date(endStr).getTime() - new Date(startStr).getTime());
            diffDays = Math.ceil(diff / (1000 * 60 * 60 * 24)) + 1;
          }
          return {
            id: l.id,
            employeeId: l.employee_id,
            employeeName: l.employee_name || 'Employee',
            employeeCode: l.employee_code || '-',
            department: l.department || '-',
            type: l.leave_type,
            session: l.session || 'Full Day',
            startDate: startStr,
            endDate: endStr,
            duration: `${startStr}${endStr && endStr !== startStr ? ' to ' + endStr : ''} (${diffDays}d${l.session && l.session !== 'Full Day' ? ', ' + l.session : ''})`,
            reason: l.reason || '-',
            status: l.status ? l.status.charAt(0).toUpperCase() + l.status.slice(1).toLowerCase() : 'Pending',
            appliedDate: l.created_at ? String(l.created_at).substring(0, 10) : startStr,
            raw: l
          };
        });
        this.isLoadingLeaves = false;
        this.cdr.markForCheck();
      },
      error: () => {
        this.isLoadingLeaves = false;
        this.leaveRequests = [];
        this.messageService.add({ severity: 'error', summary: 'Error', detail: 'Failed to load team leave requests' });
        this.cdr.markForCheck();
      }
    });
  }

  loadTeamShortLeaves(): void {
    this.isLoadingShortLeaves = true;
    this.cdr.markForCheck();
    this.shortLeaveService.getTeamShortLeaves().subscribe({
      next: (res: any) => {
        const raw = res?.data || [];
        this.shortLeaveRequests = raw.map((item: any) => ({
          ...item,
          leaveDate: item.leave_date ? String(item.leave_date).substring(0, 10) : (item.date || ''),
          employeeName: item.employee_name || 'Employee'
        }));
        this.isLoadingShortLeaves = false;
        this.cdr.markForCheck();
      },
      error: () => {
        this.isLoadingShortLeaves = false;
        this.shortLeaveRequests = [];
        this.cdr.markForCheck();
      }
    });
  }

  loadTeamBalances(): void {
    this.isLoadingBalances = true;
    this.cdr.markForCheck();
    this.leaveService.getTeamLeaveSummary().subscribe({
      next: (res: any) => {
        this.teamBalances = res?.data || [];
        this.isLoadingBalances = false;
        this.cdr.markForCheck();
      },
      error: () => {
        this.teamBalances = [];
        this.isLoadingBalances = false;
        this.cdr.markForCheck();
      }
    });
  }

  onLeaveTabChange(tab: string): void {
    this.leaveActiveTab = tab;
    this.cdr.markForCheck();
  }

  onShortLeaveTabChange(tab: string): void {
    this.shortLeaveActiveTab = tab;
    this.cdr.markForCheck();
  }

  triggerLeaveAction(req: any, type: 'Approve' | 'Reject'): void {
    this.selectedLeave = req;
    this.actionType = type;
    this.actionRemarks = '';
    this.showConfirmModal = true;
    this.cdr.markForCheck();
  }

  confirmLeaveAction(confirm: boolean): void {
    this.showConfirmModal = false;
    if (!confirm || !this.selectedLeave || !this.actionType) {
      this.selectedLeave = null;
      this.actionType = null;
      this.cdr.markForCheck();
      return;
    }

    const nextStatus = this.actionType === 'Approve' ? 'APPROVED' : 'REJECTED';
    const req = this.selectedLeave;
    this.leaveService.updateLeaveStatus(req.id, nextStatus, this.actionRemarks || undefined).subscribe({
      next: () => {
        this.messageService.add({
          severity: nextStatus === 'APPROVED' ? 'success' : 'warn',
          summary: `Leave ${nextStatus === 'APPROVED' ? 'Approved' : 'Rejected'}`,
          detail: `Leave request for ${req.employeeName} updated.`
        });
        this.showDetailsDrawer = false;
        this.notificationService.triggerRefresh();
        this.loadTeamLeaves();
        this.loadTeamBalances();
      },
      error: (err: any) => {
        this.messageService.add({
          severity: 'error',
          summary: 'Error',
          detail: err?.error?.message || 'Failed to update leave status.'
        });
      }
    });

    this.selectedLeave = null;
    this.actionType = null;
    this.cdr.markForCheck();
  }

  viewLeaveDetails(req: any): void {
    this.selectedLeave = req;
    this.showDetailsDrawer = true;
    this.leaveHistory = [];
    this.isLoadingHistory = true;
    this.cdr.markForCheck();

    this.leaveService.getLeaveHistory(req.id).subscribe({
      next: (res: any) => {
        this.leaveHistory = res?.data || [];
        this.isLoadingHistory = false;
        this.cdr.markForCheck();
      },
      error: () => {
        this.isLoadingHistory = false;
        this.cdr.markForCheck();
      }
    });
  }

  openApplyLeaveDrawer(): void {
    this.selectedMemberBalance = null;
    this.applyLeaveForm.reset({
      employeeId: null,
      leaveType: 'Casual Leave',
      startDate: new Date(),
      endDate: new Date(),
      session: 'Full Day',
      reason: '',
      autoApprove: true,
      remarks: 'Applied & Approved by Reporting Manager'
    });
    this.applyLeaveDrawerVisible = true;
    this.cdr.markForCheck();
  }

  onTeamMemberSelectedForLeave(employeeId: number): void {
    if (!employeeId) {
      this.selectedMemberBalance = null;
      this.rebuildTeamLeaveTypeOptions();
      this.cdr.markForCheck();
      return;
    }
    this.leaveService.getLeaveBalances(employeeId).subscribe({
      next: (res) => {
        this.selectedMemberBalance = res?.data || null;
        this.rebuildTeamLeaveTypeOptions();
        this.cdr.markForCheck();
      },
      error: () => {
        this.selectedMemberBalance = null;
        this.rebuildTeamLeaveTypeOptions();
        this.cdr.markForCheck();
      }
    });
  }

  onTeamLeaveDatesOrSessionChanged(): void {
    this.rebuildTeamLeaveTypeOptions();
    this.cdr.markForCheck();
  }

  submitTeamLeave(): void {
    if (this.applyLeaveForm.invalid) {
      this.applyLeaveForm.markAllAsTouched();
      this.messageService.add({ severity: 'error', summary: 'Validation Error', detail: 'Please fill all required fields.' });
      return;
    }

    const val = this.applyLeaveForm.getRawValue();
    const formatDate = (d: any) => {
      const dt = new Date(d);
      return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
    };

    const payload = {
      employeeId: val.employeeId,
      leaveType: val.leaveType,
      startDate: formatDate(val.startDate),
      endDate: formatDate(val.endDate),
      session: val.session,
      reason: val.reason,
      autoApprove: !!val.autoApprove,
      remarks: val.remarks
    };

    this.isSubmittingLeave = true;
    this.cdr.markForCheck();

    this.leaveService.createLeave(payload).subscribe({
      next: (res: any) => {
        this.isSubmittingLeave = false;
        this.applyLeaveDrawerVisible = false;
        this.messageService.add({
          severity: 'success',
          summary: 'Success',
          detail: res?.message || 'Leave added for team member.'
        });
        this.notificationService.triggerRefresh();
        this.loadTeamLeaves();
        this.loadTeamBalances();
      },
      error: (err: any) => {
        this.isSubmittingLeave = false;
        this.messageService.add({
          severity: 'error',
          summary: 'Error',
          detail: err?.error?.message || 'Failed to add leave.'
        });
        this.cdr.markForCheck();
      }
    });
  }

  openApplyShortLeaveDrawer(): void {
    this.applyShortLeaveForm.reset({
      employeeId: null,
      leave_date: new Date(),
      session: 'First Session',
      reason: '',
      autoApprove: true
    });
    this.applyShortLeaveDrawerVisible = true;
    this.cdr.markForCheck();
  }

  submitTeamShortLeave(): void {
    if (this.applyShortLeaveForm.invalid) {
      this.applyShortLeaveForm.markAllAsTouched();
      this.messageService.add({ severity: 'error', summary: 'Validation Error', detail: 'Please fill all required fields.' });
      return;
    }

    const val = this.applyShortLeaveForm.getRawValue();
    const dt = new Date(val.leave_date);
    const formattedDate = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;

    this.isSubmittingShortLeave = true;
    this.cdr.markForCheck();

    this.shortLeaveService.createShortLeave({
      employee_id: val.employeeId,
      leave_date: formattedDate,
      session: val.session,
      reason: val.reason,
      autoApprove: !!val.autoApprove
    }).subscribe({
      next: (res: any) => {
        this.isSubmittingShortLeave = false;
        this.applyShortLeaveDrawerVisible = false;
        this.messageService.add({
          severity: 'success',
          summary: 'Success',
          detail: res?.message || 'Short leave added for team member.'
        });
        this.notificationService.triggerRefresh();
        this.loadTeamShortLeaves();
      },
      error: (err: any) => {
        this.isSubmittingShortLeave = false;
        this.messageService.add({
          severity: 'error',
          summary: 'Error',
          detail: err?.error?.message || 'Failed to add short leave.'
        });
        this.cdr.markForCheck();
      }
    });
  }

  approveShortLeave(req: ShortLeaveRequest): void {
    this.confirmationService.confirm({
      message: `Approve 2-hour short leave for ${(req as any).employeeName || req.employee_name || 'Employee'}?`,
      header: 'Approve Short Leave',
      icon: 'pi pi-check-circle',
      accept: () => {
        this.shortLeaveService.updateStatus(req.id, 'APPROVED', 'Approved by Reporting Manager').subscribe({
          next: () => {
            this.messageService.add({ severity: 'success', summary: 'Approved', detail: 'Short leave approved.' });
            this.notificationService.triggerRefresh();
            this.loadTeamShortLeaves();
          },
          error: (err: any) => {
            this.messageService.add({ severity: 'error', summary: 'Error', detail: err?.error?.message || 'Failed to approve.' });
          }
        });
      }
    });
  }

  rejectShortLeave(req: ShortLeaveRequest): void {
    this.confirmationService.confirm({
      message: `Reject 2-hour short leave for ${(req as any).employeeName || req.employee_name || 'Employee'}?`,
      header: 'Reject Short Leave',
      icon: 'pi pi-times-circle',
      accept: () => {
        this.shortLeaveService.updateStatus(req.id, 'REJECTED', 'Rejected by Reporting Manager').subscribe({
          next: () => {
            this.messageService.add({ severity: 'warn', summary: 'Rejected', detail: 'Short leave rejected.' });
            this.notificationService.triggerRefresh();
            this.loadTeamShortLeaves();
          },
          error: (err: any) => {
            this.messageService.add({ severity: 'error', summary: 'Error', detail: err?.error?.message || 'Failed to reject.' });
          }
        });
      }
    });
  }

  getStatusSeverity(status: string): 'success' | 'info' | 'warn' | 'danger' | 'secondary' | 'contrast' | undefined {
    switch ((status || '').toUpperCase()) {
      case 'APPROVED': return 'success';
      case 'PENDING': return 'warn';
      case 'REJECTED': return 'danger';
      case 'WITHDRAWN': return 'secondary';
      default: return 'info';
    }
  }
}
