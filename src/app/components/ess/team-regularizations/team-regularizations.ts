import { ChangeDetectionStrategy, ChangeDetectorRef, Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, FormGroup, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { Breadcrumb } from 'primeng/breadcrumb';
import { ButtonModule } from 'primeng/button';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { DatePickerModule } from 'primeng/datepicker';
import { DrawerModule } from 'primeng/drawer';
import { SelectModule } from 'primeng/select';
import { TextareaModule } from 'primeng/textarea';
import { ToastModule } from 'primeng/toast';
import { TooltipModule } from 'primeng/tooltip';
import { ConfirmationService, MessageService } from 'primeng/api';
import { AttendanceService } from '../../../shared/services/attendance.service';
import { EmployeeManagementService } from '../../../shared/services/employee-management.service';
import { NotificationService } from '../../../shared/services/notification.service';
import { TableColumn, TableTemplate, Tab } from '../../../shared/ui/table-template/table-template';
import { parseLocalDatetime } from '../../../shared/utils/date-utils';

@Component({
  selector: 'app-team-regularizations',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    ReactiveFormsModule,
    Breadcrumb,
    ButtonModule,
    DrawerModule,
    DatePickerModule,
    TextareaModule,
    ToastModule,
    SelectModule,
    ConfirmDialogModule,
    TooltipModule,
    TableTemplate
  ],
  providers: [MessageService, ConfirmationService],
  templateUrl: './team-regularizations.html',
  styleUrl: './team-regularizations.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class TeamRegularizations implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly attendanceService = inject(AttendanceService);
  private readonly employeeService = inject(EmployeeManagementService);
  private readonly notificationService = inject(NotificationService);
  private readonly messageService = inject(MessageService);
  private readonly cdr = inject(ChangeDetectorRef);
  private readonly route = inject(ActivatedRoute);

  breadcrumbItems: any[] = [
    { label: 'My Team', icon: 'pi pi-users', routerLink: '/ess/reportings-attendance' },
    { label: 'Team Regularizations', icon: 'pi pi-check-square' }
  ];

  columns: TableColumn[] = [
    { key: 'action', header: 'Action' },
    { key: 'employee', header: 'Employee' },
    { key: 'attendanceDate', header: 'Attendance Date', pipe: 'date', pipeArgs: 'dd-MM-yyyy' },
    { key: 'correctionType', header: 'Type' },
    { key: 'checkIn', header: 'Check In', pipe: 'date', pipeArgs: 'hh:mm a' },
    { key: 'checkOut', header: 'Check Out', pipe: 'date', pipeArgs: 'hh:mm a' },
    { key: 'reason', header: 'Reason' },
    { key: 'status', header: 'Status' },
    { key: 'submittedOn', header: 'Submitted On', pipe: 'date' }
  ];

  tabs: Tab[] = [
    { label: 'Pending', value: 'Pending', icon: 'pi pi-clock' },
    { label: 'Approved', value: 'Approved', icon: 'pi pi-check-circle' },
    { label: 'Rejected', value: 'Rejected', icon: 'pi pi-times-circle' },
    { label: 'All', value: 'All', icon: 'pi pi-list' }
  ];

  correctionTypes = [
    { label: 'All Types', value: 'All' },
    { label: 'Missed Punch', value: 'Missed Punch' },
    { label: 'Late In', value: 'Late In' },
    { label: 'Early Out', value: 'Early Out' },
    { label: 'Half Day Correction', value: 'Half Day Correction' },
    { label: 'Other Correction', value: 'Other Correction' }
  ];

  applyCorrectionTypes = [
    { label: 'Missed Punch', value: 'Missed Punch' },
    { label: 'Late In', value: 'Late In' },
    { label: 'Early Out', value: 'Early Out' },
    { label: 'Half Day Correction', value: 'Half Day Correction' },
    { label: 'Other Correction', value: 'Other Correction' }
  ];

  requests: any[] = [];
  teamMembers: Array<{ label: string; value: number; employee: any }> = [];
  activeTab = 'Pending';
  typeFilter = 'All';
  isLoading = false;
  maxDate: Date = new Date();

  // Process / View Drawer
  detailDrawerVisible = false;
  historyDrawerVisible = false;
  selectedRequest: any = null;
  historyEvents: any[] = [];
  processForm: FormGroup;
  isApproving = false;
  isRejecting = false;

  // Add Regularization on Behalf Drawer
  addDrawerVisible = false;
  isSubmittingAdd = false;
  addForm: FormGroup;
  selectedFileName = '';
  selectedFileBase64 = '';

  constructor() {
    this.processForm = this.fb.group({
      managerRemarks: ['', Validators.required]
    });

    const defaultIn = new Date();
    defaultIn.setHours(10, 0, 0, 0);
    const defaultOut = new Date();
    defaultOut.setHours(19, 0, 0, 0);

    this.addForm = this.fb.group({
      employeeId: [null, Validators.required],
      attendanceDate: [new Date(), Validators.required],
      correctionType: ['Missed Punch', Validators.required],
      checkIn: [defaultIn, Validators.required],
      checkOut: [defaultOut, Validators.required],
      reason: ['', [Validators.required, Validators.minLength(10), Validators.maxLength(200)]],
      autoApprove: [true],
      managerRemarks: ['Approved by Reporting Manager']
    });
  }

  ngOnInit(): void {
    this.loadMyTeam();
    this.loadTeamRequests();
    this.route.queryParams.subscribe(params => {
      if (params['employeeId'] || params['date']) {
        const empId = params['employeeId'] ? Number(params['employeeId']) : null;
        const dt = params['date'] ? new Date(params['date']) : new Date();
        setTimeout(() => this.openAddDrawer(empId, dt), 250);
      }
    });
  }

  get pendingCount(): number {
    return this.requests.filter(r => (r.status || '').toLowerCase() === 'pending').length;
  }

  get approvedCount(): number {
    return this.requests.filter(r => (r.status || '').toLowerCase() === 'approved').length;
  }

  get rejectedCount(): number {
    return this.requests.filter(r => (r.status || '').toLowerCase() === 'rejected').length;
  }

  get filteredRequests(): any[] {
    return this.requests.filter(req => {
      const statusLower = (req.status || '').toLowerCase();
      let matchesTab = true;
      if (this.activeTab === 'Pending') matchesTab = statusLower === 'pending';
      else if (this.activeTab === 'Approved') matchesTab = statusLower === 'approved';
      else if (this.activeTab === 'Rejected') matchesTab = statusLower === 'rejected';

      const matchesType = this.typeFilter !== 'All' ? req.correctionType === this.typeFilter : true;
      return matchesTab && matchesType;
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

  loadTeamRequests(): void {
    this.isLoading = true;
    this.cdr.markForCheck();
    this.attendanceService.getTeamRegularizations(1, 200, 'All', '').subscribe({
      next: (res: any) => {
        const items = Array.isArray(res) ? res : (res?.data || []);
        this.requests = items.map((item: any) => ({
          id: item.id,
          employeeId: item.employeeId || item.employee_id,
          employeeName: item.employeeName || item.employee_name || 'Employee',
          employeeCode: item.employeeCode || item.employee_code || '',
          department: item.department || 'Team',
          attendanceDate: item.attendanceDate || item.attendance_date,
          correctionType: item.correctionType || item.correction_type || 'Missed Punch',
          checkIn: parseLocalDatetime(item.checkIn || item.check_in),
          checkOut: parseLocalDatetime(item.checkOut || item.check_out),
          reason: item.reason || '',
          status: item.status || 'Pending',
          managerStatus: item.managerStatus || item.manager_status || 'PENDING',
          submittedOn: item.submittedOn || item.createdAt || item.created_at || new Date(),
          managerRemarks: item.managerRemarks || item.manager_remarks || '',
          hrRemarks: item.hrRemarks || item.hr_remarks || '',
          approvedByName: item.approvedByName || item.approved_by_name || '',
          attachmentUrl: item.attachmentUrl || item.attachment_url || null
        }));
        this.isLoading = false;
        this.cdr.markForCheck();
      },
      error: () => {
        this.isLoading = false;
        this.requests = [];
        this.messageService.add({ severity: 'error', summary: 'Error', detail: 'Failed to load team regularization requests' });
        this.cdr.markForCheck();
      }
    });
  }

  onTabChange(tab: string): void {
    this.activeTab = tab;
    this.cdr.markForCheck();
  }

  clearFilters(): void {
    this.activeTab = 'Pending';
    this.typeFilter = 'All';
    this.loadTeamRequests();
  }

  openAddDrawer(preselectedEmployeeId: number | null = null, preselectedDate?: Date): void {
    const defaultIn = new Date();
    defaultIn.setHours(10, 0, 0, 0);
    const defaultOut = new Date();
    defaultOut.setHours(19, 0, 0, 0);

    const targetDate = preselectedDate && !isNaN(preselectedDate.getTime()) ? preselectedDate : new Date();
    this.addForm.reset({
      employeeId: preselectedEmployeeId,
      attendanceDate: targetDate,
      correctionType: 'Missed Punch',
      checkIn: defaultIn,
      checkOut: defaultOut,
      reason: '',
      autoApprove: true,
      managerRemarks: 'Approved by Reporting Manager'
    });
    this.selectedFileName = '';
    this.selectedFileBase64 = '';
    this.addDrawerVisible = true;
    this.cdr.markForCheck();
  }

  onFileSelected(event: any): void {
    const file = event.target.files?.[0];
    if (file) {
      this.selectedFileName = file.name;
      const reader = new FileReader();
      reader.onload = (e: any) => {
        this.selectedFileBase64 = e.target.result;
        this.cdr.markForCheck();
      };
      reader.readAsDataURL(file);
    }
  }

  submitAddRegularization(): void {
    if (this.addForm.invalid) {
      this.addForm.markAllAsTouched();
      this.messageService.add({ severity: 'error', summary: 'Validation Error', detail: 'Please complete all required fields.' });
      return;
    }

    const val = this.addForm.getRawValue();
    const dt = new Date(val.attendanceDate);
    const formattedDate = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;

    const combineDateAndTime = (dateStr: string, timeVal: Date) => {
      const t = new Date(timeVal);
      const hh = String(t.getHours()).padStart(2, '0');
      const mm = String(t.getMinutes()).padStart(2, '0');
      return `${dateStr} ${hh}:${mm}:00`;
    };

    const payload = {
      employeeId: val.employeeId,
      attendanceDate: formattedDate,
      correctionType: val.correctionType,
      checkIn: combineDateAndTime(formattedDate, val.checkIn),
      checkOut: combineDateAndTime(formattedDate, val.checkOut),
      reason: val.reason,
      attachmentUrl: this.selectedFileBase64 || null,
      autoApprove: !!val.autoApprove,
      managerRemarks: val.managerRemarks || 'Added & Approved by Reporting Manager'
    };

    this.isSubmittingAdd = true;
    this.cdr.markForCheck();

    this.attendanceService.submitRegularization(payload).subscribe({
      next: (res: any) => {
        this.isSubmittingAdd = false;
        this.addDrawerVisible = false;
        this.messageService.add({
          severity: 'success',
          summary: 'Success',
          detail: res?.message || 'Team attendance regularization submitted successfully.'
        });
        this.notificationService.triggerRefresh();
        this.loadTeamRequests();
      },
      error: (err: any) => {
        this.isSubmittingAdd = false;
        this.messageService.add({
          severity: 'error',
          summary: 'Error',
          detail: err?.error?.message || 'Failed to submit regularization.'
        });
        this.cdr.markForCheck();
      }
    });
  }

  openDetailDrawer(req: any): void {
    this.selectedRequest = req;
    this.processForm.patchValue({
      managerRemarks: req.managerRemarks || ''
    });
    this.detailDrawerVisible = true;
    this.cdr.markForCheck();
  }

  processRequest(status: 'Approved' | 'Rejected'): void {
    if (!this.selectedRequest) return;
    if (this.processForm.invalid) {
      this.processForm.markAllAsTouched();
      return;
    }

    if (status === 'Approved') this.isApproving = true;
    else this.isRejecting = true;
    this.cdr.markForCheck();

    const remarks = this.processForm.value.managerRemarks;
    this.attendanceService
      .updateRegularizationStatus(this.selectedRequest.id, status, undefined, remarks, 'manager')
      .subscribe({
        next: () => {
          this.isApproving = false;
          this.isRejecting = false;
          this.detailDrawerVisible = false;
          this.messageService.add({
            severity: 'success',
            summary: `Request ${status}`,
            detail: `Regularization request ${status.toLowerCase()} successfully.`
          });
          this.notificationService.triggerRefresh();
          this.loadTeamRequests();
        },
        error: (err: any) => {
          this.isApproving = false;
          this.isRejecting = false;
          this.messageService.add({
            severity: 'error',
            summary: 'Error',
            detail: err?.error?.message || 'Failed to update regularization status.'
          });
          this.cdr.markForCheck();
        }
      });
  }

  viewHistory(req: any): void {
    this.selectedRequest = req;
    this.historyEvents = [];
    this.historyDrawerVisible = true;
    this.attendanceService.getRegularizationHistory(req.id).subscribe({
      next: (res: any) => {
        if (res.success && res.data) {
          this.historyEvents = res.data.map((h: any) => ({
            status: h.status,
            date: h.created_at,
            icon: h.status === 'Approved' ? 'pi pi-check' : (h.status === 'Rejected' ? 'pi pi-times' : 'pi pi-clock'),
            color: h.status === 'Approved' ? 'bg-emerald-500' : (h.status === 'Rejected' ? 'bg-rose-500' : 'bg-amber-500'),
            title: `Request ${h.status}`,
            description: `${h.status} by ${h.action_by_name || 'System'}${h.action_by_designation ? ' (' + h.action_by_designation + ')' : ''}. Remarks: ${h.remarks || 'No remarks provided.'}`
          }));
        }
        this.cdr.markForCheck();
      },
      error: () => {
        this.messageService.add({ severity: 'error', summary: 'Failed', detail: 'Unable to fetch history' });
        this.cdr.markForCheck();
      }
    });
  }

  getInitials(name: string): string {
    return (name || 'E').split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2);
  }
}
