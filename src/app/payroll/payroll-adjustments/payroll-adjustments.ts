import { ChangeDetectionStrategy, ChangeDetectorRef, Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms';
import { BreadcrumbModule } from 'primeng/breadcrumb';
import { ButtonModule } from 'primeng/button';
import { DialogModule } from 'primeng/dialog';
import { TableModule } from 'primeng/table';
import { ToastModule } from 'primeng/toast';
import { MessageService } from 'primeng/api';
import { PayrollService } from '../../shared/services/payroll.service';
import { EmployeeSalaryRow, PayrollAdjustment } from '../../shared/models/payroll.model';

@Component({
  selector: 'app-payroll-adjustments',
  standalone: true,
  imports: [CommonModule, FormsModule, ReactiveFormsModule, BreadcrumbModule, ButtonModule, DialogModule, TableModule, ToastModule],
  providers: [MessageService],
  templateUrl: './payroll-adjustments.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PayrollAdjustmentsComponent implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly payrollService = inject(PayrollService);
  private readonly messageService = inject(MessageService);
  private readonly cdr = inject(ChangeDetectorRef);

  breadcrumbItems = [
    { label: 'Payroll', icon: 'pi pi-money-bill', routerLink: '/payroll/payroll-dashboard' },
    { label: 'Payroll Adjustments & Arrears' },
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

  adjustments: PayrollAdjustment[] = [];
  employees: EmployeeSalaryRow[] = [];
  loading = false;
  saving = false;
  syncingExpenses = false;
  search = '';
  showModal = false;

  adjustmentTypes = [
    { label: 'Salary Arrear (Earning)', value: 'ARREAR', category: 'EARNING' },
    { label: 'Previous Month Adjustment (Earning)', value: 'PREVIOUS_MONTH_ADJUSTMENT', category: 'EARNING' },
    { label: 'One-Time Earning', value: 'ONE_TIME_EARNING', category: 'EARNING' },
    { label: 'Bonus', value: 'BONUS', category: 'EARNING' },
    { label: 'Incentive', value: 'INCENTIVE', category: 'EARNING' },
    { label: 'Reimbursement', value: 'REIMBURSEMENT', category: 'EARNING' },
    { label: 'One-Time Deduction', value: 'ONE_TIME_DEDUCTION', category: 'DEDUCTION' },
    { label: 'Salary Recovery', value: 'SALARY_RECOVERY', category: 'DEDUCTION' },
    { label: 'Loan Recovery', value: 'LOAN_RECOVERY', category: 'DEDUCTION' },
    { label: 'Advance Salary Recovery', value: 'ADVANCE_SALARY', category: 'DEDUCTION' },
    { label: 'Payroll Reversal', value: 'REVERSAL', category: 'DEDUCTION' },
  ];

  form = this.fb.group({
    employee_id: [null as number | null, Validators.required],
    adjustment_type: ['ARREAR', Validators.required],
    category: ['EARNING', Validators.required],
    title: ['', Validators.required],
    amount: [0, [Validators.required, Validators.min(1)]],
    is_taxable: [true],
    reason: ['', [Validators.required, Validators.minLength(3)]],
  });

  ngOnInit(): void {
    this.payrollService.listEmployeeSalaries().subscribe({ next: (res) => { this.employees = res?.data || []; this.cdr.markForCheck(); } });
    this.loadAdjustments();
  }

  loadAdjustments(): void {
    this.loading = true;
    this.cdr.markForCheck();
    this.payrollService.listAdjustments({ month: this.selectedMonth, year: this.selectedYear }).subscribe({
      next: (res) => {
        this.loading = false;
        this.adjustments = res?.data || [];
        this.cdr.markForCheck();
      },
      error: (err) => {
        this.loading = false;
        this.messageService.add({ severity: 'error', summary: 'Error', detail: err?.error?.message || 'Failed to load adjustments.' });
        this.cdr.markForCheck();
      },
    });
  }

  get filteredAdjustments(): PayrollAdjustment[] {
    const q = this.search.trim().toLowerCase();
    if (!q) return this.adjustments;
    return this.adjustments.filter((a) => `${a.employee_name} ${a.employee_code} ${a.title} ${a.adjustment_type} ${a.reason}`.toLowerCase().includes(q));
  }

  onTypeChange(): void {
    const found = this.adjustmentTypes.find((t) => t.value === this.form.value.adjustment_type);
    if (found) {
      this.form.patchValue({
        category: found.category,
        is_taxable: found.value !== 'REIMBURSEMENT' && found.category === 'EARNING',
      });
    }
  }

  openAddModal(): void {
    this.form.reset({
      employee_id: this.employees[0]?.employee_id || null,
      adjustment_type: 'ARREAR',
      category: 'EARNING',
      title: '',
      amount: 0,
      is_taxable: true,
      reason: '',
    });
    this.showModal = true;
    this.cdr.markForCheck();
  }

  submitAdjustment(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    this.saving = true;
    this.cdr.markForCheck();
    this.payrollService.createAdjustment({
      ...this.form.value,
      month: this.selectedMonth,
      year: this.selectedYear,
    }).subscribe({
      next: (res) => {
        this.saving = false;
        if (res?.success) {
          this.showModal = false;
          this.messageService.add({ severity: 'success', summary: 'Added', detail: 'Adjustment recorded and queued for payroll.' });
          this.loadAdjustments();
        }
        this.cdr.markForCheck();
      },
      error: (err) => {
        this.saving = false;
        this.messageService.add({ severity: 'error', summary: 'Error', detail: err?.error?.message || 'Could not create adjustment.' });
        this.cdr.markForCheck();
      },
    });
  }

  cancelAdjustment(adj: PayrollAdjustment): void {
    this.payrollService.cancelAdjustment(adj.id).subscribe({
      next: () => {
        this.messageService.add({ severity: 'success', summary: 'Cancelled', detail: 'Adjustment cancelled.' });
        this.loadAdjustments();
      },
      error: (err) => {
        this.messageService.add({ severity: 'error', summary: 'Error', detail: err?.error?.message || 'Could not cancel adjustment.' });
      },
    });
  }

  syncExpenses(): void {
    this.syncingExpenses = true;
    this.cdr.markForCheck();
    this.payrollService.syncExpensesToAdjustments(this.selectedMonth, this.selectedYear).subscribe({
      next: (res) => {
        this.syncingExpenses = false;
        this.messageService.add({ severity: 'success', summary: 'Expenses Synced', detail: res?.message || 'Approved expenses synced.' });
        this.loadAdjustments();
        this.cdr.markForCheck();
      },
      error: (err) => {
        this.syncingExpenses = false;
        this.messageService.add({ severity: 'error', summary: 'Sync Failed', detail: err?.error?.message || 'Could not sync expenses.' });
        this.cdr.markForCheck();
      },
    });
  }
}
