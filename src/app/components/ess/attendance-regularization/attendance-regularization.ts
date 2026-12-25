import { ChangeDetectionStrategy, Component, OnInit, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Breadcrumb } from 'primeng/breadcrumb';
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
import { ActivatedRoute } from '@angular/router';
import { AttendanceService } from '../../../shared/services/attendance.service';
import { TableColumn, TableTemplate, Tab } from '../../../shared/ui/table-template/table-template';
import { parseLocalDatetime } from '../../../shared/utils/date-utils';

export interface BulkRegularizationEntry {
  dateStr: string;
  dateObj: Date;
  correctionType: string;
  checkIn: Date;
  checkOut: Date;
  reason: string;
  customized: boolean;
}

@Component({
  selector: 'app-attendance-regularization',
  standalone: true,
  imports: [
    CommonModule,
    Breadcrumb,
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
  templateUrl: './attendance-regularization.html',
  styleUrl: './attendance-regularization.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AttendanceRegularization implements OnInit {
  breadcrumbItems: any[] = [
    { label: 'Employee Self Service', icon: 'pi pi-home', routerLink: '/ess' },
    { label: 'Attendance Regularization', icon: 'pi pi-calendar-plus', routerLink: '/ess/attendance-regularization' }
  ];

  isFullScreen: boolean = false;
  requests: any[] = [];
  // Filter bindings
  searchQuery: string = '';
  statusFilter: string = 'All';
  monthFilter: string = 'All';
  maxDate: Date = new Date();

  // Modal / Drawer variables
  drawerVisible: boolean = false;
  viewDrawerVisible: boolean = false;
  historyDrawerVisible: boolean = false;
  drawerType: 'add' | 'edit' = 'add';
  applyMode: 'single' | 'multiple' = 'single';
  selectedRequest: any = null;
  historyEvents: any[] = [];
  isLoading: boolean = false;
  isSubmitting: boolean = false;

  // Multi-date state
  selectedMultipleDates: Date[] = [];
  rangeStartDate: Date | null = null;
  rangeEndDate: Date | null = null;
  bulkEntries: BulkRegularizationEntry[] = [];
  showPerDateEditor: boolean = false;
  bulkFailures: Array<{ attendanceDate: string; message: string }> = [];

  activeTab: string = 'All';

  get tabs(): Tab[] {
    const pending = this.requests.filter(r => (r.status || '').toUpperCase() === 'PENDING').length;
    const approved = this.requests.filter(r => (r.status || '').toUpperCase() === 'APPROVED').length;
    const rejected = this.requests.filter(r => (r.status || '').toUpperCase() === 'REJECTED').length;
    const processed = this.requests.filter(r => (r.status || '').toUpperCase() !== 'PENDING').length;

    return [
      { label: 'Pending', value: 'Pending', icon: 'pi pi-clock', count: pending },
      { label: 'Approved', value: 'Approved', icon: 'pi pi-check-circle', count: approved },
      { label: 'Rejected', value: 'Rejected', icon: 'pi pi-times-circle', count: rejected },
      { label: 'Processed', value: 'Processed', icon: 'pi pi-check', count: processed },
      { label: 'All', value: 'All', icon: 'pi pi-list', count: this.requests.length }
    ];
  }

  onTabChange(tab: string) {
    this.activeTab = tab;
    this.cdr.markForCheck();
  }

  columns: TableColumn[] = [
    { key: 'actions', header: 'Action' },
    { key: 'attendanceDate', header: 'Attendance Date' },
    { key: 'correctionType', header: 'Correction Type' },
    { key: 'checkIn', header: 'Check In' },
    { key: 'checkOut', header: 'Check Out' },
    { key: 'reason', header: 'Reason' },
    { key: 'status', header: 'Status' },
    { key: 'managerRemarks', header: 'Manager Remarks' },
    { key: 'approvedByName', header: 'Approved By' },
    { key: 'submittedOn', header: 'Submitted On' },
  ];

  rowActions = [
    { label: 'View', icon: 'pi pi-eye', id: 'view' },
    { label: 'Edit', icon: 'pi pi-pencil', id: 'edit' },
    { label: 'History', icon: 'pi pi-history', id: 'history' },
    { label: 'Delete', icon: 'pi pi-trash', id: 'delete' }
  ];

  pageSize = 10;
  totalCount = 0;
  pageNo = 1;

  regForm!: FormGroup;
  selectedFileName: string = '';
  selectedFileBase64: string = '';

  // Select Options
  correctionTypes = [
    { label: 'Missed Punch', value: 'Missed Punch' },
    { label: 'Late In', value: 'Late In' },
    { label: 'Early Out', value: 'Early Out' },
    { label: 'Half Day Correction', value: 'Half Day Correction' },
    { label: 'Other Correction', value: 'Other Correction' }
  ];

  monthOptions = [
    { label: 'All Months', value: 'All' },
    { label: 'January', value: '1' },
    { label: 'February', value: '2' },
    { label: 'March', value: '3' },
    { label: 'April', value: '4' },
    { label: 'May', value: '5' },
    { label: 'June', value: '6' },
    { label: 'July', value: '7' },
    { label: 'August', value: '8' },
    { label: 'September', value: '9' },
    { label: 'October', value: '10' },
    { label: 'November', value: '11' },
    { label: 'December', value: '12' }
  ];

  constructor(
    private fb: FormBuilder,
    private messageService: MessageService,
    private confirmationService: ConfirmationService,
    private cdr: ChangeDetectorRef,
    private attendanceService: AttendanceService,
    private route: ActivatedRoute
  ) { }

  ngOnInit() {
    this.initForm();
    this.fetchRequests();
    this.checkQueryParamDate();
  }

  checkQueryParamDate() {
    this.route.queryParams.subscribe(params => {
      if (params['date']) {
        const targetDate = new Date(params['date']);
        if (!isNaN(targetDate.getTime())) {
          setTimeout(() => this.openNewDrawer(targetDate, 'single'), 200);
        }
      }
    });
  }

  toggleFullScreen(): void {
    this.isFullScreen = !this.isFullScreen;
    this.cdr.markForCheck();
  }

  parseDatetime(val: any): Date | null {
    return parseLocalDatetime(val);
  }

  private createDefaultTime(hours: number, minutes: number = 0): Date {
    const d = new Date();
    d.setHours(hours, minutes, 0, 0);
    return d;
  }

  private formatDateStr(d: any): string {
    if (!d) return '';
    if (typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d.trim())) {
      return d.trim();
    }
    const dt = new Date(d);
    if (isNaN(dt.getTime())) return '';
    return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
  }

  private combineDateAndTime(dateStr: string, timeVal: Date): string {
    const t = new Date(timeVal);
    const hh = String(t.getHours()).padStart(2, '0');
    const mm = String(t.getMinutes()).padStart(2, '0');
    return `${dateStr} ${hh}:${mm}:00`;
  }

  fetchRequests() {
    this.isLoading = true;
    this.cdr.markForCheck();
    this.attendanceService.getMyRegularizations().subscribe({
      next: (res) => {
        if (res && res.data) {
          this.requests = res.data.map((req: any) => ({
            ...req,
            id: req.id,
            attendanceDate: req.attendanceDate || req.attendance_date,
            correctionType: req.correctionType,
            checkIn: this.parseDatetime(req.checkIn),
            checkOut: this.parseDatetime(req.checkOut),
            reason: req.reason,
            status: req.status,
            submittedOn: req.createdAt ? new Date(req.createdAt) : null,
            managerRemarks: req.managerRemarks,
            hrRemarks: req.hrRemarks,
            approvedBy: req.approvedBy,
            approvedByName: req.approvedByName,
            employeeName: req.employeeName,
            attachmentUrl: req.attachmentUrl || req.attachment_url || null
          }));
        } else {
          this.requests = [];
        }
        this.isLoading = false;
        this.cdr.markForCheck();
      },
      error: (err) => {
        console.error(err);
        this.isLoading = false;
        this.messageService.add({ severity: 'error', summary: 'Error', detail: 'Failed to fetch requests' });
        this.cdr.markForCheck();
      }
    });
  }

  initForm() {
    this.regForm = this.fb.group({
      attendanceDate: [null, Validators.required],
      correctionType: ['Missed Punch', Validators.required],
      checkIn: [this.createDefaultTime(10, 0), Validators.required],
      checkOut: [this.createDefaultTime(19, 0), Validators.required],
      reason: ['', [Validators.required, Validators.minLength(10), Validators.maxLength(200)]]
    });

    // Keep un-customized bulk rows synced with shared defaults
    this.regForm.valueChanges.subscribe((val) => {
      if (this.applyMode === 'multiple' && this.bulkEntries.length > 0) {
        let changed = false;
        this.bulkEntries.forEach(entry => {
          if (!entry.customized) {
            if (val.correctionType) entry.correctionType = val.correctionType;
            if (val.checkIn instanceof Date && !isNaN(val.checkIn.getTime())) entry.checkIn = new Date(val.checkIn);
            if (val.checkOut instanceof Date && !isNaN(val.checkOut.getTime())) entry.checkOut = new Date(val.checkOut);
            changed = true;
          }
        });
        if (changed) this.cdr.markForCheck();
      }
    });
  }

  // Filter Logic
  get filteredRequests(): any[] {
    return this.requests.filter(req => {
      let matchesTab = true;
      const statusUpper = (req.status || '').toUpperCase();

      if (this.activeTab === 'Pending') {
        matchesTab = statusUpper === 'PENDING';
      } else if (this.activeTab === 'Approved') {
        matchesTab = statusUpper === 'APPROVED';
      } else if (this.activeTab === 'Rejected') {
        matchesTab = statusUpper === 'REJECTED';
      } else if (this.activeTab === 'Processed') {
        matchesTab = statusUpper !== 'PENDING';
      }

      let matchesMonth = true;
      if (this.monthFilter !== 'All' && req.attendanceDate) {
        const dt = new Date(req.attendanceDate);
        matchesMonth = !isNaN(dt.getTime()) && (dt.getMonth() + 1).toString() === this.monthFilter;
      }

      return matchesTab && matchesMonth;
    });
  }

  clearFilters() {
    this.activeTab = 'All';
    this.monthFilter = 'All';
    this.cdr.markForCheck();
  }

  isInvalid(controlName: string): boolean {
    const control = this.regForm.get(controlName);
    return !!(control?.invalid && (control?.touched || control?.dirty));
  }

  setApplyMode(mode: 'single' | 'multiple'): void {
    if (this.drawerType === 'edit') return;
    this.applyMode = mode;
    this.bulkFailures = [];

    const dateCtrl = this.regForm.get('attendanceDate');
    if (mode === 'multiple') {
      dateCtrl?.clearValidators();
      const singleDate = dateCtrl?.value;
      if (this.bulkEntries.length === 0 && singleDate instanceof Date && !isNaN(singleDate.getTime())) {
        this.selectedMultipleDates = [singleDate];
        this.syncBulkEntriesFromDates(this.selectedMultipleDates);
      }
    } else {
      dateCtrl?.setValidators([Validators.required]);
    }
    dateCtrl?.updateValueAndValidity();
    this.cdr.markForCheck();
  }

  onMultipleDatesChange(dates: Date[] | null): void {
    const cleanDates = (dates || []).filter(d => d instanceof Date && !isNaN(d.getTime()));
    this.selectedMultipleDates = cleanDates;
    this.syncBulkEntriesFromDates(cleanDates);
    this.bulkFailures = [];
    this.cdr.markForCheck();
  }

  addDateRangeToSelection(): void {
    if (!this.rangeStartDate || !this.rangeEndDate) {
      this.messageService.add({
        severity: 'warn',
        summary: 'Select Range',
        detail: 'Please select both From Date and To Date.'
      });
      return;
    }

    const start = new Date(this.rangeStartDate);
    start.setHours(0, 0, 0, 0);
    const end = new Date(this.rangeEndDate);
    end.setHours(0, 0, 0, 0);

    if (end < start) {
      this.messageService.add({
        severity: 'warn',
        summary: 'Invalid Range',
        detail: 'To Date must be on or after From Date.'
      });
      return;
    }

    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const maxEnd = end > today ? today : end;

    const existingMap = new Map<string, Date>();
    this.selectedMultipleDates.forEach(d => {
      const key = this.formatDateStr(d);
      if (key) existingMap.set(key, d);
    });

    const cur = new Date(start);
    let addedCount = 0;
    let skippedSundays = 0;

    while (cur <= maxEnd && existingMap.size < 31) {
      if (cur.getDay() === 0) {
        skippedSundays++;
      } else {
        const key = this.formatDateStr(cur);
        if (key && !existingMap.has(key)) {
          existingMap.set(key, new Date(cur));
          addedCount++;
        }
      }
      cur.setDate(cur.getDate() + 1);
    }

    const mergedDates = Array.from(existingMap.values()).sort((a, b) => a.getTime() - b.getTime());
    this.selectedMultipleDates = mergedDates;
    this.syncBulkEntriesFromDates(mergedDates);
    this.rangeStartDate = null;
    this.rangeEndDate = null;

    if (addedCount > 0) {
      this.messageService.add({
        severity: 'info',
        summary: 'Dates Added',
        detail: `Added ${addedCount} working day(s)${skippedSundays > 0 ? ` (${skippedSundays} Sunday skipped)` : ''}.`
      });
    } else {
      this.messageService.add({
        severity: 'info',
        summary: 'No New Dates',
        detail: 'All eligible dates in that range were already selected (max 31).'
      });
    }
    this.cdr.markForCheck();
  }

  private syncBulkEntriesFromDates(dates: Date[]): void {
    const existingByDate = new Map(this.bulkEntries.map(e => [e.dateStr, e]));
    const defaults = this.regForm.getRawValue();
    const defaultType = defaults.correctionType || 'Missed Punch';
    const defaultIn = defaults.checkIn instanceof Date ? new Date(defaults.checkIn) : this.createDefaultTime(10, 0);
    const defaultOut = defaults.checkOut instanceof Date ? new Date(defaults.checkOut) : this.createDefaultTime(19, 0);

    const uniqueDatesMap = new Map<string, Date>();
    for (const d of dates) {
      const key = this.formatDateStr(d);
      if (key && !uniqueDatesMap.has(key)) {
        uniqueDatesMap.set(key, new Date(d));
      }
    }

    const sortedKeys = Array.from(uniqueDatesMap.keys()).sort();
    this.bulkEntries = sortedKeys.map(dateStr => {
      const prev = existingByDate.get(dateStr);
      if (prev) return prev;
      return {
        dateStr,
        dateObj: uniqueDatesMap.get(dateStr)!,
        correctionType: defaultType,
        checkIn: new Date(defaultIn),
        checkOut: new Date(defaultOut),
        reason: '',
        customized: false
      };
    });
  }

  markEntryCustomized(entry: BulkRegularizationEntry): void {
    entry.customized = true;
    this.cdr.markForCheck();
  }

  applyDefaultsToAllEntries(): void {
    const defaults = this.regForm.getRawValue();
    const defaultType = defaults.correctionType || 'Missed Punch';
    const defaultIn = defaults.checkIn instanceof Date ? new Date(defaults.checkIn) : this.createDefaultTime(10, 0);
    const defaultOut = defaults.checkOut instanceof Date ? new Date(defaults.checkOut) : this.createDefaultTime(19, 0);

    this.bulkEntries = this.bulkEntries.map(e => ({
      ...e,
      correctionType: defaultType,
      checkIn: new Date(defaultIn),
      checkOut: new Date(defaultOut),
      reason: '',
      customized: false
    }));
    this.messageService.add({ severity: 'info', summary: 'Defaults Applied', detail: 'Synced default timings and type to all selected dates.' });
    this.cdr.markForCheck();
  }

  removeBulkEntry(dateStr: string): void {
    this.bulkEntries = this.bulkEntries.filter(e => e.dateStr !== dateStr);
    this.selectedMultipleDates = this.bulkEntries.map(e => e.dateObj);
    this.bulkFailures = this.bulkFailures.filter(f => f.attendanceDate !== dateStr);
    this.cdr.markForCheck();
  }

  clearAllMultipleDates(): void {
    this.bulkEntries = [];
    this.selectedMultipleDates = [];
    this.bulkFailures = [];
    this.cdr.markForCheck();
  }

  openNewDrawer(targetDate?: Date | string, initialMode: 'single' | 'multiple' = 'single') {
    this.drawerType = 'add';
    this.applyMode = initialMode;
    this.drawerVisible = true;
    this.bulkEntries = [];
    this.selectedMultipleDates = [];
    this.rangeStartDate = null;
    this.rangeEndDate = null;
    this.showPerDateEditor = false;
    this.bulkFailures = [];

    let parsedDate: Date | null = null;
    if (targetDate) {
      parsedDate = targetDate instanceof Date ? targetDate : new Date(targetDate);
      if (isNaN(parsedDate.getTime())) parsedDate = null;
    }

    const dateCtrl = this.regForm.get('attendanceDate');
    if (initialMode === 'multiple') {
      dateCtrl?.clearValidators();
    } else {
      dateCtrl?.setValidators([Validators.required]);
    }
    dateCtrl?.updateValueAndValidity();

    this.regForm.reset({
      attendanceDate: parsedDate,
      correctionType: 'Missed Punch',
      checkIn: this.createDefaultTime(10, 0),
      checkOut: this.createDefaultTime(19, 0),
      reason: ''
    });

    if (initialMode === 'multiple' && parsedDate) {
      this.selectedMultipleDates = [parsedDate];
      this.syncBulkEntriesFromDates(this.selectedMultipleDates);
    }

    this.selectedFileName = '';
    this.selectedFileBase64 = '';
    this.cdr.markForCheck();
  }

  openEditDrawer(req: any) {
    this.drawerType = 'edit';
    this.applyMode = 'single';
    this.selectedRequest = req;
    this.drawerVisible = true;
    this.bulkFailures = [];
    this.selectedFileName = req.attachmentUrl ? (req.attachmentUrl.startsWith('data:') ? 'Uploaded Attachment' : req.attachmentUrl) : '';
    this.selectedFileBase64 = req.attachmentUrl || '';

    this.regForm.get('attendanceDate')?.setValidators([Validators.required]);
    this.regForm.get('attendanceDate')?.updateValueAndValidity();

    const parsedAttendanceDate = req.attendanceDate ? new Date(req.attendanceDate) : null;

    this.regForm.patchValue({
      attendanceDate: parsedAttendanceDate && !isNaN(parsedAttendanceDate.getTime()) ? parsedAttendanceDate : req.attendanceDate,
      correctionType: req.correctionType,
      checkIn: req.checkIn || this.createDefaultTime(10, 0),
      checkOut: req.checkOut || this.createDefaultTime(19, 0),
      reason: req.reason
    });
    this.cdr.markForCheck();
  }

  openViewDrawer(req: any) {
    this.selectedRequest = req;
    this.viewDrawerVisible = true;
    this.cdr.markForCheck();
  }

  openHistoryDrawer(req: any) {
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
            description: `${h.status} by ${h.action_by_name || 'System'}${h.action_by_designation ? ' (' + h.action_by_designation + ')' : ''}. Remarks: ${h.remarks || 'No remarks provided.'}`,
            actionByName: h.action_by_name || 'System',
            actionByDesignation: h.action_by_designation || ''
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

  onFileSelected(event: any) {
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

  onSubmit() {
    this.bulkFailures = [];

    if (this.drawerType === 'add' && this.applyMode === 'multiple') {
      if (this.bulkEntries.length === 0) {
        this.messageService.add({
          severity: 'error',
          summary: 'Select Dates',
          detail: 'Please select at least one attendance date to regularize.'
        });
        return;
      }

      if (this.regForm.invalid) {
        this.regForm.markAllAsTouched();
        this.messageService.add({
          severity: 'error',
          summary: 'Validation Error',
          detail: 'Please fill default correction type, timings, and reason (10-200 chars).'
        });
        return;
      }

      const formValue = this.regForm.getRawValue();
      const entries = this.bulkEntries.map(entry => {
        const entryReason = (entry.reason || '').trim() || String(formValue.reason || '').trim();
        return {
          attendanceDate: entry.dateStr,
          correctionType: entry.correctionType || formValue.correctionType,
          checkIn: this.combineDateAndTime(entry.dateStr, entry.checkIn || formValue.checkIn),
          checkOut: this.combineDateAndTime(entry.dateStr, entry.checkOut || formValue.checkOut),
          reason: entryReason,
          attachmentUrl: this.selectedFileBase64 || this.selectedFileName || null
        };
      });

      this.isSubmitting = true;
      this.cdr.markForCheck();

      this.attendanceService.submitBulkRegularizations({ entries }).subscribe({
        next: (res: any) => {
          this.isSubmitting = false;
          const failed = res?.data?.failed || [];
          const createdCount = res?.data?.createdCount ?? entries.length;

          this.messageService.add({
            severity: 'success',
            summary: 'Submitted',
            detail: res?.message || `${createdCount} regularization request(s) submitted successfully!`
          });

          this.fetchRequests();

          if (failed.length > 0) {
            this.bulkFailures = failed;
            const failedSet = new Set(failed.map((f: any) => f.attendanceDate));
            this.bulkEntries = this.bulkEntries.filter(e => failedSet.has(e.dateStr));
            this.selectedMultipleDates = this.bulkEntries.map(e => e.dateObj);
            this.messageService.add({
              severity: 'warn',
              summary: `${failed.length} Date(s) Skipped`,
              detail: 'Review the highlighted dates inside the drawer.',
              life: 6000
            });
          } else {
            this.drawerVisible = false;
          }
          this.cdr.markForCheck();
        },
        error: (err: any) => {
          console.error(err);
          this.isSubmitting = false;
          this.bulkFailures = err?.error?.data?.failed || [];
          const errorMsg = err?.error?.message || 'Failed to submit bulk regularization requests';
          this.messageService.add({ severity: 'error', summary: 'Error', detail: errorMsg });
          this.cdr.markForCheck();
        }
      });
      return;
    }

    if (this.regForm.invalid) {
      this.regForm.markAllAsTouched();
      this.messageService.add({ severity: 'error', summary: 'Validation Error', detail: 'Please fill all required fields correctly.' });
      return;
    }

    this.isSubmitting = true;
    this.cdr.markForCheck();
    const formValue = this.regForm.getRawValue();
    const dateStr = this.formatDateStr(formValue.attendanceDate);

    const payload = {
      attendanceDate: dateStr,
      correctionType: formValue.correctionType,
      checkIn: this.combineDateAndTime(dateStr, formValue.checkIn),
      checkOut: this.combineDateAndTime(dateStr, formValue.checkOut),
      reason: formValue.reason,
      attachmentUrl: this.selectedFileBase64 || this.selectedFileName || null
    };

    if (this.drawerType === 'add') {
      this.attendanceService.submitRegularization(payload).subscribe({
        next: () => {
          this.isSubmitting = false;
          this.messageService.add({ severity: 'success', summary: 'Success', detail: 'Regularization request submitted successfully!' });
          this.drawerVisible = false;
          this.fetchRequests();
        },
        error: (err) => {
          console.error(err);
          this.isSubmitting = false;
          const errorMsg = err.error?.message || 'Failed to submit regularization request';
          this.messageService.add({ severity: 'error', summary: 'Error', detail: errorMsg });
          this.cdr.markForCheck();
        }
      });
    } else if (this.drawerType === 'edit') {
      this.attendanceService.updateRegularization(this.selectedRequest.id, payload).subscribe({
        next: () => {
          this.isSubmitting = false;
          this.messageService.add({ severity: 'success', summary: 'Success', detail: 'Regularization request updated successfully!' });
          this.drawerVisible = false;
          this.fetchRequests();
        },
        error: (err) => {
          console.error(err);
          this.isSubmitting = false;
          const errorMsg = err.error?.message || 'Failed to update regularization request';
          this.messageService.add({ severity: 'error', summary: 'Error', detail: errorMsg });
          this.cdr.markForCheck();
        }
      });
    }
  }

  onDelete(id: string) {
    this.confirmationService.confirm({
      message: 'Are you sure you want to delete this regularization request?',
      header: 'Confirm Deletion',
      icon: 'pi pi-exclamation-triangle',
      accept: () => {
        this.isLoading = true;
        this.cdr.markForCheck();
        this.attendanceService.deleteRegularization(id).subscribe({
          next: () => {
            this.messageService.add({ severity: 'success', summary: 'Deleted', detail: 'Regularization request deleted successfully!' });
            this.fetchRequests();
          },
          error: (err) => {
            console.error(err);
            this.isLoading = false;
            const errorMsg = err.error?.message || 'Failed to delete regularization request';
            this.messageService.add({ severity: 'error', summary: 'Error', detail: errorMsg });
            this.cdr.markForCheck();
          }
        });
      }
    });
  }

  onRefresh() {
    this.isLoading = true;
    this.fetchRequests();
    setTimeout(() => {
      this.messageService.add({ severity: 'info', summary: 'Refreshed', detail: 'Regularization requests list is up to date.' });
    }, 500);
  }

  disableAction = (actionId: string, row: any): boolean => {
    if (row.status !== 'Pending' && row.status !== 'Rejected') {
      if (actionId === 'edit') return true;
    }
    if (row.status !== 'Pending') {
      if (actionId === 'delete') return true;
    }
    return false;
  };

  onActionClicked(event: { actionId: string; row: any }) {
    if (event.actionId === 'edit') {
      this.openEditDrawer(event.row);
    } else if (event.actionId === 'view') {
      this.openViewDrawer(event.row);
    } else if (event.actionId === 'history') {
      this.openHistoryDrawer(event.row);
    } else if (event.actionId === 'delete') {
      this.onDelete(event.row.id);
    }
  }

  onPageChange(page: number) {
    this.pageNo = page;
  }

  onSearchChange(text: string) {
    this.searchQuery = text;
  }

  onPageSizeChange(size: number) {
    this.pageSize = size;
  }
}
