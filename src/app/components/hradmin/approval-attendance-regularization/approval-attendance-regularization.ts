import { ChangeDetectionStrategy, Component, OnInit, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { AppBreadcrumb } from '../../../shared/ui/breadcrumb/breadcrumb';
import { ButtonModule } from 'primeng/button';
import { FormBuilder, FormGroup, Validators, ReactiveFormsModule, FormsModule } from '@angular/forms';
import { DrawerModule } from 'primeng/drawer';
import { DatePickerModule } from 'primeng/datepicker';
import { TextareaModule } from 'primeng/textarea';
import { ToastModule } from 'primeng/toast';
import { SelectModule } from 'primeng/select';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { TooltipModule } from 'primeng/tooltip';
import { MessageService, ConfirmationService } from 'primeng/api';
import { AttendanceService } from '../../../shared/services/attendance.service';
import { NotificationService } from '../../../shared/services/notification.service';
import { TableColumn, TableTemplate, Tab } from '../../../shared/ui/table-template/table-template';

import { parseLocalDatetime } from '../../../shared/utils/date-utils';

@Component({
  selector: 'app-approval-attendance-regularization',
  standalone: true,
  imports: [
    CommonModule,
    AppBreadcrumb,
    ButtonModule,
    ReactiveFormsModule,
    FormsModule,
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
  templateUrl: './approval-attendance-regularization.html',
  styleUrl: './approval-attendance-regularization.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ApprovalAttendanceRegularization implements OnInit {
  breadcrumbItems: any[] = [
    { label: 'HR Administration', icon: 'pi pi-home', routerLink: '/hradmin' },
    { label: 'Regularization Approvals', icon: 'pi pi-check-square', routerLink: '/hradmin/approval-attendance-regularization' }
  ];

  columns: TableColumn[] = [
    { key: 'checkbox', header: '', isVisible: true },
    { key: 'action', header: 'Action' },
    { key: 'employee', header: 'Employee' },
    { key: 'attendanceDate', header: 'Attendance Date', pipe: 'date', pipeArgs: 'dd-MM-yyyy' },
    { key: 'correctionType', header: 'Type' },
    { key: 'checkIn', header: 'Check In', pipe: 'date', pipeArgs: 'hh:mm a' },
    { key: 'checkOut', header: 'Check Out', pipe: 'date', pipeArgs: 'hh:mm a' },
    { key: 'reason', header: 'Reason' },
    { key: 'status', header: 'Status' },
    { key: 'submittedOn', header: 'Submitted On', pipe: 'date' },
  ];

  // Requests array
  requests: any[] = [];

  // Filter bindings
  activeTab: string = 'Pending';
  typeFilter: string = 'All';
  employeeFilter: string = 'All';

  // Multi-select state for bulk approve/reject
  selectedIds = new Set<number>();
  bulkDrawerVisible: boolean = false;
  bulkActionType: 'Approved' | 'Rejected' = 'Approved';
  bulkProcessForm: FormGroup;
  isBulkProcessing: boolean = false;

  readonly approveQuickRemarks = [
    'Verified and Approved',
    'Approved - Client / Field Work',
    'Approved in Bulk'
  ];

  readonly rejectQuickRemarks = [
    'Insufficient justification provided',
    'Please verify punch timings and resubmit',
    'Attendance discrepancy could not be verified'
  ];

  // Drawer states
  detailDrawerVisible: boolean = false;
  historyDrawerVisible: boolean = false;
  selectedRequest: any = null;
  historyEvents: any[] = [];
  processForm: FormGroup;
  isLoading: boolean = false;
  isApproving: boolean = false;
  isRejecting: boolean = false;

  isDetailDrawerFullScreen = false;
  isHistoryDrawerFullScreen = false;

  toggleDetailDrawerFullScreen(): void {
    this.isDetailDrawerFullScreen = !this.isDetailDrawerFullScreen;
  }

  toggleHistoryDrawerFullScreen(): void {
    this.isHistoryDrawerFullScreen = !this.isHistoryDrawerFullScreen;
  }

  correctionTypes = [
    { label: 'All Types', value: 'All' },
    { label: 'Missed Punch', value: 'Missed Punch' },
    { label: 'Late In', value: 'Late In' },
    { label: 'Early Out', value: 'Early Out' },
    { label: 'Half Day Correction', value: 'Half Day Correction' },
    { label: 'Other Correction', value: 'Other Correction' }
  ];

  constructor(
    private messageService: MessageService,
    private confirmationService: ConfirmationService,
    private attendanceService: AttendanceService,
    private notificationService: NotificationService,
    private cdr: ChangeDetectorRef,
    private fb: FormBuilder
  ) {
    this.processForm = this.fb.group({
      hrRemarks: ['', Validators.required]
    });
    this.bulkProcessForm = this.fb.group({
      hrRemarks: ['', Validators.required]
    });
  }

  get tabs(): Tab[] {
    const pending = this.requests.filter(r => this.isPending(r)).length;
    const hrFallback = this.requests.filter(r => this.isPending(r) && r.reportingManagerAvailable === false).length;
    const approved = this.requests.filter(r => (r.status || '').toLowerCase() === 'approved').length;
    const rejected = this.requests.filter(r => (r.status || '').toLowerCase() === 'rejected').length;

    return [
      { label: 'Pending', value: 'Pending', icon: 'pi pi-clock', count: pending },
      { label: 'HR Fallback (No Mgr)', value: 'HR_FALLBACK', icon: 'pi pi-shield', count: hrFallback },
      { label: 'Approved', value: 'Approved', icon: 'pi pi-check-circle', count: approved },
      { label: 'Rejected', value: 'Rejected', icon: 'pi pi-times-circle', count: rejected },
      { label: 'All', value: 'All', icon: 'pi pi-list', count: this.requests.length }
    ];
  }

  get employeeOptions(): Array<{ label: string; value: string }> {
    const seen = new Map<string, string>();
    for (const r of this.requests) {
      const key = String(r.employeeId || r.employeeName || '');
      if (key && !seen.has(key)) {
        const label = r.employeeCode ? `${r.employeeName} (${r.employeeCode})` : r.employeeName;
        seen.set(key, label);
      }
    }
    const opts = [{ label: 'All Employees', value: 'All' }];
    seen.forEach((label, value) => opts.push({ label, value }));
    return opts;
  }

  onTabChange(tab: string) {
    this.activeTab = tab;
    this.pruneInvisibleSelection();
    this.cdr.markForCheck();
  }

  onFilterChange() {
    this.pruneInvisibleSelection();
    this.cdr.markForCheck();
  }

  isPending(req: any): boolean {
    return (req?.status || '').toLowerCase() === 'pending';
  }

  parseDatetime(val: any): Date | null {
    return parseLocalDatetime(val);
  }

  ngOnInit() {
    this.loadCompanyRequests();
  }

  loadCompanyRequests() {
    this.isLoading = true;
    this.cdr.markForCheck();
    this.attendanceService.getCompanyRegularizations(1, 500, '', '').subscribe({
      next: (response: any) => {
        const items = Array.isArray(response) ? response : (response?.data || []);
        if (items && items.length > 0) {
          this.requests = items.map((item: any) => ({
            id: Number(item.id || item.regularizationId),
            employeeId: Number(item.employeeId || item.employee_id || 0),
            employeeName: item.employee_name || item.employeeName || 'Employee',
            employeeCode: item.employee_code || item.employeeCode || '',
            department: item.department_name || item.department || 'Staff',
            attendanceDate: item.attendanceDate || item.attendance_date,
            correctionType: item.correctionType || item.correction_type || 'Punch Correction',
            checkIn: this.parseDatetime(item.check_in || item.checkIn),
            checkOut: this.parseDatetime(item.check_out || item.checkOut),
            reason: item.reason || '',
            status: item.status || 'Pending',
            submittedOn: item.submittedOn || item.createdAt || item.created_at || new Date(),
            managerRemarks: item.managerRemarks || item.manager_remarks || item.remarks || '',
            hrRemarks: item.hrRemarks || item.hr_remarks || '',
            approvedByName: item.approved_by_name || item.approvedByName || '',
            attachmentUrl: item.attachmentUrl || item.attachment_url || null,
            reportingManagerName: item.reporting_manager_name || item.reportingManagerName || null,
            reportingManagerAvailable: item.reporting_manager_available,
            managerUnavailableReason: item.manager_unavailable_reason || null
          }));
        } else {
          this.requests = [];
        }
        this.pruneInvisibleSelection();
        this.isLoading = false;
        this.cdr.markForCheck();
      },
      error: (err: any) => {
        this.isLoading = false;
        this.messageService.add({
          severity: 'error',
          summary: 'Error',
          detail: err?.error?.message || 'Failed to load regularization requests.'
        });
        this.cdr.markForCheck();
      }
    });
  }

  onStatusFilterChange() {
    this.pruneInvisibleSelection();
    this.cdr.markForCheck();
  }

  // Filters computed requests
  get filteredRequests(): any[] {
    return this.requests.filter((req: any) => {
      let matchesTab = true;
      const statusLower = (req.status || '').toLowerCase();

      if (this.activeTab === 'Pending') {
        matchesTab = statusLower === 'pending';
      } else if (this.activeTab === 'HR_FALLBACK') {
        matchesTab = statusLower === 'pending' && req.reportingManagerAvailable === false;
      } else if (this.activeTab === 'Approved') {
        matchesTab = statusLower === 'approved';
      } else if (this.activeTab === 'Rejected') {
        matchesTab = statusLower === 'rejected';
      } else if (this.activeTab === 'Processed') {
        matchesTab = statusLower !== 'pending';
      }

      const matchesType = this.typeFilter !== 'All' ? req.correctionType === this.typeFilter : true;
      const empKey = String(req.employeeId || req.employeeName || '');
      const matchesEmployee = this.employeeFilter !== 'All' ? empKey === this.employeeFilter : true;

      return matchesTab && matchesType && matchesEmployee;
    });
  }

  // Bulk Selection helpers
  get selectableFilteredRequests(): any[] {
    return this.filteredRequests.filter(r => this.isPending(r));
  }

  get selectedRequests(): any[] {
    return this.requests.filter(r => this.selectedIds.has(Number(r.id)) && this.isPending(r));
  }

  get selectedEmployeeCount(): number {
    const uniqueEmps = new Set(
      this.selectedRequests.map(r => r.employeeId || r.employeeName)
    );
    return uniqueEmps.size;
  }

  get isAllSelected(): boolean {
    const selectable = this.selectableFilteredRequests;
    return selectable.length > 0 && selectable.every(r => this.selectedIds.has(Number(r.id)));
  }

  get isSomeSelected(): boolean {
    const selectable = this.selectableFilteredRequests;
    if (selectable.length === 0) return false;
    const count = selectable.filter(r => this.selectedIds.has(Number(r.id))).length;
    return count > 0 && count < selectable.length;
  }

  isSelected(req: any): boolean {
    return this.selectedIds.has(Number(req?.id));
  }

  toggleSelectOne(req: any, checked: boolean): void {
    if (!this.isPending(req)) return;
    const id = Number(req.id);
    if (checked) {
      this.selectedIds.add(id);
    } else {
      this.selectedIds.delete(id);
    }
    this.cdr.markForCheck();
  }

  toggleSelectAll(checked: boolean): void {
    const selectable = this.selectableFilteredRequests;
    if (checked) {
      selectable.forEach(r => this.selectedIds.add(Number(r.id)));
    } else {
      selectable.forEach(r => this.selectedIds.delete(Number(r.id)));
    }
    this.cdr.markForCheck();
  }

  clearSelection(): void {
    this.selectedIds.clear();
    this.cdr.markForCheck();
  }

  removeFromSelection(id: number): void {
    this.selectedIds.delete(Number(id));
    if (this.selectedRequests.length === 0) {
      this.bulkDrawerVisible = false;
    }
    this.cdr.markForCheck();
  }

  private pruneInvisibleSelection(): void {
    const visiblePendingIds = new Set(this.selectableFilteredRequests.map(r => Number(r.id)));
    Array.from(this.selectedIds).forEach(id => {
      if (!visiblePendingIds.has(id)) {
        this.selectedIds.delete(id);
      }
    });
  }

  openBulkActionDrawer(action: 'Approved' | 'Rejected'): void {
    if (this.selectedRequests.length === 0) {
      this.messageService.add({
        severity: 'warn',
        summary: 'No Selection',
        detail: 'Please select at least one pending regularization request.'
      });
      return;
    }
    this.bulkActionType = action;
    this.bulkProcessForm.reset({
      hrRemarks: action === 'Approved' ? 'Verified and Approved' : ''
    });
    this.bulkDrawerVisible = true;
    this.cdr.markForCheck();
  }

  applyBulkQuickRemark(remark: string): void {
    this.bulkProcessForm.patchValue({ hrRemarks: remark });
    this.cdr.markForCheck();
  }

  submitBulkAction(): void {
    const selected = this.selectedRequests;
    if (selected.length === 0) {
      this.bulkDrawerVisible = false;
      return;
    }
    if (this.bulkProcessForm.invalid) {
      this.bulkProcessForm.markAllAsTouched();
      return;
    }

    const requestIds = selected.map(r => Number(r.id));
    const remarks = String(this.bulkProcessForm.value.hrRemarks || '').trim();
    if (!remarks) {
      this.bulkProcessForm.get('hrRemarks')?.setErrors({ required: true });
      this.bulkProcessForm.markAllAsTouched();
      return;
    }

    this.isBulkProcessing = true;
    this.cdr.markForCheck();

    this.attendanceService.bulkUpdateRegularizationStatus({
      requestIds,
      status: this.bulkActionType,
      hrRemarks: remarks
    }).subscribe({
      next: (res: any) => {
        this.isBulkProcessing = false;
        this.bulkDrawerVisible = false;
        this.clearSelection();

        const data = res?.data;
        const processedCount = data?.processedCount ?? requestIds.length;
        const failedCount = data?.failedCount ?? 0;

        this.messageService.add({
          severity: 'success',
          summary: `Bulk ${this.bulkActionType}`,
          detail: res?.message || `${processedCount} request(s) ${this.bulkActionType.toLowerCase()} successfully.`
        });

        if (failedCount > 0 && Array.isArray(data?.failed) && data.failed.length > 0) {
          const reasons = data.failed
            .slice(0, 3)
            .map((f: any) => `#${f.id}: ${f.reason}`)
            .join(' | ');
          this.messageService.add({
            severity: 'warn',
            summary: `${failedCount} Request(s) Skipped`,
            detail: reasons,
            life: 6000
          });
        }

        this.notificationService.triggerRefresh();
        this.loadCompanyRequests();
      },
      error: (err: any) => {
        this.isBulkProcessing = false;
        this.messageService.add({
          severity: 'error',
          summary: 'Bulk Action Failed',
          detail: err?.error?.message || 'Unable to process selected regularization requests.'
        });
        this.cdr.markForCheck();
      }
    });
  }

  clearFilters() {
    this.activeTab = 'Pending';
    this.typeFilter = 'All';
    this.employeeFilter = 'All';
    this.clearSelection();
    this.loadCompanyRequests();
  }

  openDetailDrawer(req: any) {
    this.selectedRequest = req;
    this.processForm.patchValue({
      hrRemarks: req.hrRemarks || ''
    });
    this.detailDrawerVisible = true;
    this.cdr.markForCheck();
  }

  viewHistory(req: any) {
    this.selectedRequest = req;
    this.historyEvents = [];
    this.historyDrawerVisible = true;
    this.isLoading = true;
    this.attendanceService.getRegularizationHistory(req.id).subscribe({
      next: (res: any) => {
        this.isLoading = false;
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
        this.isLoading = false;
        this.messageService.add({ severity: 'error', summary: 'Failed', detail: 'Unable to fetch history' });
        this.cdr.markForCheck();
      }
    });
  }

  processRequest(status: 'Approved' | 'Rejected') {
    if (!this.selectedRequest) return;
    if (this.processForm.invalid) {
      this.processForm.markAllAsTouched();
      return;
    }

    if (status === 'Approved') {
      this.isApproving = true;
    } else {
      this.isRejecting = true;
    }
    this.cdr.markForCheck();

    const finalStatus = status;
    const currentRemarks = String(this.processForm.value.hrRemarks || '').trim();

    this.attendanceService.updateRegularizationStatus(this.selectedRequest.id, finalStatus, currentRemarks).subscribe({
      next: () => {
        this.selectedIds.delete(Number(this.selectedRequest.id));
        this.requests = this.requests.map((req: any) => {
          if (req.id === this.selectedRequest.id) {
            return {
              ...req,
              status: status,
              hrRemarks: currentRemarks
            };
          }
          return req;
        });

        this.detailDrawerVisible = false;
        this.isApproving = false;
        this.isRejecting = false;
        this.messageService.add({ severity: 'success', summary: 'Success', detail: `Request ${status} successfully!` });
        this.notificationService.triggerRefresh();
        this.cdr.markForCheck();
      },
      error: (err: any) => {
        this.isApproving = false;
        this.isRejecting = false;
        this.messageService.add({
          severity: 'error',
          summary: 'Error',
          detail: err?.error?.message || `Failed to ${status.toLowerCase()} regularization request.`
        });
        this.cdr.markForCheck();
      }
    });
  }

  onRefresh() {
    this.loadCompanyRequests();
    this.messageService.add({ severity: 'info', summary: 'Refreshed', detail: 'Fetched latest synchronization requests.' });
  }

  getInitials(name: string): string {
    return (name || 'E').split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2);
  }
}
