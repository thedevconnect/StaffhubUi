import { ChangeDetectionStrategy, ChangeDetectorRef, Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { BreadcrumbModule } from 'primeng/breadcrumb';
import { ButtonModule } from 'primeng/button';
import { DialogModule } from 'primeng/dialog';
import { TableModule } from 'primeng/table';
import { ToastModule } from 'primeng/toast';
import { MessageService } from 'primeng/api';
import { PayrollService } from '../../shared/services/payroll.service';
import { PayrollRun, PayrollRunEmployee } from '../../shared/models/payroll.model';

@Component({
  selector: 'app-payroll-processing',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink, BreadcrumbModule, ButtonModule, DialogModule, TableModule, ToastModule],
  providers: [MessageService],
  templateUrl: './payroll-processing.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PayrollProcessingComponent implements OnInit {
  private readonly payrollService = inject(PayrollService);
  private readonly messageService = inject(MessageService);
  private readonly cdr = inject(ChangeDetectorRef);

  breadcrumbItems = [
    { label: 'Payroll', icon: 'pi pi-money-bill', routerLink: '/payroll/payroll-dashboard' },
    { label: 'Payroll Processing' },
  ];

  selectedMonth = new Date().getMonth() + 1;
  selectedYear = new Date().getFullYear();
  months = [
    { label: 'January', value: 1 }, { label: 'February', value: 2 }, { label: 'March', value: 3 },
    { label: 'April', value: 4 }, { label: 'May', value: 5 }, { label: 'June', value: 6 },
    { label: 'July', value: 7 }, { label: 'August', value: 8 }, { label: 'September', value: 9 },
    { label: 'October', value: 10 }, { label: 'November', value: 11 }, { label: 'December', value: 12 },
  ];
  years = [this.selectedYear - 1, this.selectedYear, this.selectedYear + 1];

  loading = false;
  processing = false;
  submitting = false;
  search = '';
  departmentFilter = 'ALL';

  activeRun: PayrollRun | null = null;
  previewData: any = null;
  expandedIds = new Set<number>();

  // Edit permitted inputs modal
  showEditModal = false;
  editTarget: PayrollRunEmployee | null = null;
  editLopDays = 0;
  editOvertimeHours = 0;
  editIsOnHold = false;
  editHoldReason = '';
  editRemarks = '';
  savingEdit = false;

  // Submit modal
  showSubmitModal = false;
  submitRemarks = '';

  ngOnInit(): void {
    this.loadPeriodState();
  }

  loadPeriodState(): void {
    this.loading = true;
    this.activeRun = null;
    this.previewData = null;
    this.cdr.markForCheck();

    this.payrollService.listPayrollRuns({ year: this.selectedYear }).subscribe({
      next: (res) => {
        const match = (res?.data || []).find(
          (r) => Number(r.month) === Number(this.selectedMonth) && Number(r.year) === Number(this.selectedYear) && r.status !== 'Cancelled'
        );
        if (match) {
          this.payrollService.getPayrollRunById(match.id).subscribe({
            next: (runRes) => {
              this.loading = false;
              this.activeRun = runRes?.data || null;
              this.cdr.markForCheck();
            },
            error: () => {
              this.loading = false;
              this.cdr.markForCheck();
            },
          });
        } else {
          this.loading = false;
          this.cdr.markForCheck();
        }
      },
      error: (err) => {
        this.loading = false;
        this.messageService.add({ severity: 'error', summary: 'Error', detail: err?.error?.message || 'Failed to load payroll runs.' });
        this.cdr.markForCheck();
      },
    });
  }

  runPreview(): void {
    this.processing = true;
    this.cdr.markForCheck();
    this.payrollService.previewPayrollRun(this.selectedMonth, this.selectedYear).subscribe({
      next: (res) => {
        this.processing = false;
        this.previewData = res?.data || null;
        this.messageService.add({ severity: 'info', summary: 'Preview Ready', detail: `Calculated live preview for ${this.previewData?.employees?.length || 0} employees.` });
        this.cdr.markForCheck();
      },
      error: (err) => {
        this.processing = false;
        this.messageService.add({ severity: 'error', summary: 'Preview Failed', detail: err?.error?.message || 'Failed to calculate preview.' });
        this.cdr.markForCheck();
      },
    });
  }

  generateOrRecalculateDraft(): void {
    this.processing = true;
    this.cdr.markForCheck();
    this.payrollService.createOrRecalculateRun({
      month: this.selectedMonth,
      year: this.selectedYear,
      runId: this.activeRun?.id,
    }).subscribe({
      next: (res) => {
        this.processing = false;
        if (res?.success) {
          this.activeRun = res.data;
          this.previewData = null;
          this.messageService.add({ severity: 'success', summary: 'Draft Generated', detail: `Payroll run ${this.activeRun.run_code} saved as Draft.` });
        }
        this.cdr.markForCheck();
      },
      error: (err) => {
        this.processing = false;
        this.messageService.add({ severity: 'error', summary: 'Processing Error', detail: err?.error?.message || 'Could not process payroll.' });
        this.cdr.markForCheck();
      },
    });
  }

  get displayRows(): any[] {
    const raw = this.activeRun
      ? (this.activeRun.employees || [])
      : (this.previewData?.employees || []).map((e: any) => ({
          employee_id: e.employee_id,
          employee_code: e.employee_code,
          employee_name: e.employee_name,
          department: e.department,
          designation: e.designation,
          ...e.attendance,
          ...e.summary,
          is_on_hold: e.is_on_hold,
          hold_reason: e.hold_reason,
          bank_details_complete: e.bank?.bankDetailsComplete,
          status: e.is_on_hold ? 'On Hold' : 'Preview',
          earnings: e.earnings,
          deductions: e.deductions,
          contributions: e.contributions,
        }));

    const q = this.search.trim().toLowerCase();
    return raw.filter((r: any) => {
      if (this.departmentFilter !== 'ALL' && r.department !== this.departmentFilter) return false;
      if (!q) return true;
      return `${r.employee_name} ${r.employee_code} ${r.department} ${r.designation}`.toLowerCase().includes(q);
    });
  }

  get departments(): string[] {
    const rows: any[] = this.activeRun ? (this.activeRun.employees || []) : (this.previewData?.employees || []);
    return Array.from(new Set<string>(rows.map((r) => String(r.department || '')).filter(Boolean))).sort();
  }

  get canEditRun(): boolean {
    return !!this.activeRun && ['Draft', 'Rejected'].includes(this.activeRun.status);
  }

  toggleExpand(empId: number): void {
    if (this.expandedIds.has(empId)) this.expandedIds.delete(empId);
    else this.expandedIds.add(empId);
  }

  openEditModal(emp: PayrollRunEmployee): void {
    this.editTarget = emp;
    this.editLopDays = Number(emp.lop_days || 0);
    this.editOvertimeHours = Number(emp.overtime_hours || 0);
    this.editIsOnHold = Boolean(Number(emp.is_on_hold));
    this.editHoldReason = emp.hold_reason || '';
    this.editRemarks = emp.remarks || '';
    this.showEditModal = true;
    this.cdr.markForCheck();
  }

  saveEmployeeInputs(): void {
    if (!this.activeRun || !this.editTarget) return;
    this.savingEdit = true;
    this.cdr.markForCheck();
    this.payrollService.updateRunEmployeeInputs(this.activeRun.id, this.editTarget.employee_id, {
      lop_days: this.editLopDays,
      overtime_hours: this.editOvertimeHours,
      is_on_hold: this.editIsOnHold,
      hold_reason: this.editIsOnHold ? this.editHoldReason : null,
      remarks: this.editRemarks,
    }).subscribe({
      next: (res) => {
        this.savingEdit = false;
        this.showEditModal = false;
        this.activeRun = res?.data || this.activeRun;
        this.messageService.add({ severity: 'success', summary: 'Recalculated', detail: 'Employee payroll recalculated on backend.' });
        this.cdr.markForCheck();
      },
      error: (err) => {
        this.savingEdit = false;
        this.messageService.add({ severity: 'error', summary: 'Error', detail: err?.error?.message || 'Update failed.' });
        this.cdr.markForCheck();
      },
    });
  }

  submitForApproval(): void {
    if (!this.activeRun) return;
    this.submitting = true;
    this.cdr.markForCheck();
    this.payrollService.submitPayrollRun(this.activeRun.id, this.submitRemarks).subscribe({
      next: (res) => {
        this.submitting = false;
        this.showSubmitModal = false;
        this.activeRun = res?.data || this.activeRun;
        this.messageService.add({ severity: 'success', summary: 'Submitted', detail: 'Payroll run submitted for approval.' });
        this.cdr.markForCheck();
      },
      error: (err) => {
        this.submitting = false;
        this.messageService.add({ severity: 'error', summary: 'Error', detail: err?.error?.message || 'Submission failed.' });
        this.cdr.markForCheck();
      },
    });
  }
}
