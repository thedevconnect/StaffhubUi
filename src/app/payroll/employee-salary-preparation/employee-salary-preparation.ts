import { ChangeDetectionStrategy, ChangeDetectorRef, Component, OnInit, ViewChild, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms';
import { BreadcrumbModule } from 'primeng/breadcrumb';
import { ButtonModule } from 'primeng/button';
import { SelectModule } from 'primeng/select';
import { TableModule, Table } from 'primeng/table';
import { InputNumberModule } from 'primeng/inputnumber';
import { InputTextModule } from 'primeng/inputtext';
import { TooltipModule } from 'primeng/tooltip';
import { ToastModule } from 'primeng/toast';
import { DrawerModule } from 'primeng/drawer';
import { DialogModule } from 'primeng/dialog';
import { MessageService } from 'primeng/api';
import { saveAs } from 'file-saver';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { PayrollService } from '../../shared/services/payroll.service';
import { AuthService } from '../../shared/services/services/auth.service';
import {
  SalaryBreakupPreview,
  SalaryPreparationEmployeeDetail,
  SalaryPreparationEmployeeRow,
  SalaryPreparationOverview,
  SalaryPreparationSummary,
} from '../../shared/models/payroll.model';

@Component({
  selector: 'app-employee-salary-preparation',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    ReactiveFormsModule,
    BreadcrumbModule,
    ButtonModule,
    SelectModule,
    TableModule,
    InputNumberModule,
    InputTextModule,
    TooltipModule,
    ToastModule,
    DrawerModule,
    DialogModule,
  ],
  providers: [MessageService],
  templateUrl: './employee-salary-preparation.html',
  styleUrl: './employee-salary-preparation.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class EmployeeSalaryPreparation implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly payrollService = inject(PayrollService);
  private readonly authService = inject(AuthService);
  private readonly messageService = inject(MessageService);
  private readonly cdr = inject(ChangeDetectorRef);

  @ViewChild('dt') dt: Table | undefined;

  breadcrumbItems = [
    { label: 'Payroll', icon: 'pi pi-money-bill', routerLink: '/payroll/payroll-dashboard' },
    { label: 'Processes', icon: 'pi pi-sync' },
    { label: 'Employee Salary Preparation', icon: 'pi pi-user-edit' },
  ];

  months = [
    { label: 'January', value: 1 },
    { label: 'February', value: 2 },
    { label: 'March', value: 3 },
    { label: 'April', value: 4 },
    { label: 'May', value: 5 },
    { label: 'June', value: 6 },
    { label: 'July', value: 7 },
    { label: 'August', value: 8 },
    { label: 'September', value: 9 },
    { label: 'October', value: 10 },
    { label: 'November', value: 11 },
    { label: 'December', value: 12 },
  ];
  years: Array<{ label: string; value: number }> = [];

  salaryStatusOptions = [
    { label: 'All Salary Statuses', value: 'ALL' },
    { label: 'Salary Configured', value: 'CONFIGURED' },
    { label: 'Pending Onboarding Setup', value: 'PENDING_SETUP' },
    { label: 'Salary Not Configured', value: 'NOT_CONFIGURED' },
    { label: 'On Hold', value: 'ON_HOLD' },
  ];

  paymentModeOptions = [
    { label: 'Bank Transfer (NEFT / IMPS / WPS)', value: 'BANK_TRANSFER' },
    { label: 'UPI / Online', value: 'UPI' },
    { label: 'Cheque', value: 'CHEQUE' },
    { label: 'Cash', value: 'CASH' },
  ];

  adjustmentTypeOptions = [
    { label: 'Bonus', value: 'BONUS', category: 'EARNING' },
    { label: 'Incentive', value: 'INCENTIVE', category: 'EARNING' },
    { label: 'Salary Arrear', value: 'ARREAR', category: 'EARNING' },
    { label: 'One-Time Earning', value: 'ONE_TIME_EARNING', category: 'EARNING' },
    { label: 'Loan Recovery', value: 'LOAN_RECOVERY', category: 'DEDUCTION' },
    { label: 'Advance Salary Recovery', value: 'ADVANCE_SALARY', category: 'DEDUCTION' },
    { label: 'One-Time Deduction', value: 'ONE_TIME_DEDUCTION', category: 'DEDUCTION' },
  ];

  taxRegimeOptions = [
    { label: 'New Tax Regime', value: 'NEW' },
    { label: 'Old Tax Regime', value: 'OLD' },
    { label: 'Exempt / None', value: 'NONE' },
  ];

  revisionTypeOptions = [
    { label: 'Initial Assignment', value: 'INITIAL' },
    { label: 'Annual Increment', value: 'INCREMENT' },
    { label: 'Salary Revision', value: 'REVISION' },
    { label: 'Structure Change', value: 'STRUCTURE_CHANGE' },
    { label: 'Adjustment', value: 'ADJUSTMENT' },
  ];

  // Period & Filter state
  selectedMonth: number;
  selectedYear: number;
  searchTerm = '';
  selectedDepartment = 'ALL';
  selectedDesignation = 'ALL';
  selectedEmploymentStatus = 'ALL';
  selectedSalaryStatus = 'ALL';
  includeInactive = false;

  // Main data state
  overview: SalaryPreparationOverview | null = null;
  employees: SalaryPreparationEmployeeRow[] = [];
  loading = false;
  errorMessage: string | null = null;
  workflowBusy = false;

  // Salary Configuration / Revision Drawer state
  showConfigDrawer = false;
  configMode: 'CONFIGURE' | 'EDIT' | 'REVISION' = 'CONFIGURE';
  configEmployee: SalaryPreparationEmployeeRow | null = null;
  entryMode: 'MONTHLY' | 'ANNUAL' = 'MONTHLY';
  useCustomComponents = false;
  previewBreakup: SalaryBreakupPreview | null = null;
  previewingBreakup = false;
  savingConfig = false;

  salaryConfigForm = this.fb.group({
    structure_id: [null as number | null],
    monthly_salary: [0, [Validators.min(0)]],
    annual_ctc: [0, [Validators.min(0)]],
    basic_salary: [0, [Validators.min(0)]],
    hra_amount: [0, [Validators.min(0)]],
    conveyance_amount: [0, [Validators.min(0)]],
    special_allowance: [0, [Validators.min(0)]],
    other_earnings: [0, [Validators.min(0)]],
    bonus_amount: [0, [Validators.min(0)]],
    variable_pay: [0, [Validators.min(0)]],
    employee_deductions: [0, [Validators.min(0)]],
    effective_from: [new Date().toISOString().split('T')[0], Validators.required],
    revision_type: ['INITIAL'],
    reason: [''],
    tax_regime: ['NEW'],
    pf_opted: [true],
    esi_applicable: [true],
    pt_applicable: [true],
  });

  // Employee Detail & History Drawer state
  showDetailDrawer = false;
  detailTab: 'overview' | 'attendance' | 'history' = 'overview';
  detailLoading = false;
  detailEmployee: SalaryPreparationEmployeeRow | null = null;
  employeeDetail: SalaryPreparationEmployeeDetail | null = null;

  // Hold / Release Modal state
  showHoldModal = false;
  holdEmployee: SalaryPreparationEmployeeRow | null = null;
  holdAction: 'HOLD' | 'RELEASE' = 'HOLD';
  holdReason = '';
  savingHold = false;

  // Quick Adjustment / LOP Modal state
  showAdjustmentModal = false;
  adjustmentEmployee: SalaryPreparationEmployeeRow | null = null;
  editLopDays = 0;
  editOvertimeHours = 0;
  editRemarks = '';
  newAdjType = 'BONUS';
  newAdjTitle = '';
  newAdjAmount = 0;
  newAdjReason = '';
  savingAdjustment = false;

  // Approval / Rejection Modal state
  showDecisionModal = false;
  decisionAction: 'APPROVE' | 'REJECT' = 'APPROVE';
  decisionRemarks = '';

  // Confirm Payment Modal state
  showPaymentModal = false;
  paymentDate = new Date().toISOString().split('T')[0];
  paymentMode = 'BANK_TRANSFER';
  paymentReference = '';
  paymentNotes = '';
  confirmingPayment = false;

  // Payslip Preview Modal state
  showPayslipModal = false;
  payslipSnapshot: any = null;
  activePayslipId: number | null = null;
  activePayslipNumber = '';

  constructor() {
    const today = new Date();
    this.selectedMonth = today.getMonth() + 1;
    this.selectedYear = today.getFullYear();
    for (let y = this.selectedYear - 2; y <= this.selectedYear + 1; y += 1) {
      this.years.push({ label: String(y), value: y });
    }
  }

  ngOnInit(): void {
    this.loadOverview();
  }

  // ---------------- COMPUTED GETTERS ----------------
  get currencySymbol(): string {
    return this.overview?.currency?.symbol || '₹';
  }

  get currencyCode(): string {
    return this.overview?.currency?.code || 'INR';
  }

  get countryCode(): string {
    return (this.overview?.currency?.countryCode || 'IN').toUpperCase();
  }

  get isIndiaCompany(): boolean {
    return this.countryCode === 'IN';
  }

  get summary(): SalaryPreparationSummary {
    return (
      this.overview?.summary || {
        totalEmployees: 0,
        salaryConfigured: 0,
        salaryNotConfigured: 0,
        salaryPendingSetup: 0,
        totalMonthlySalary: 0,
        totalPayableAmount: 0,
        totalPaidAmount: 0,
        totalPendingAmount: 0,
      }
    );
  }

  get activeRun() {
    return this.overview?.activeRun || null;
  }

  get isRunLocked(): boolean {
    return Boolean(this.activeRun?.is_locked);
  }

  get departmentOptions(): Array<{ label: string; value: string }> {
    const depts = this.overview?.filterOptions?.departments || [];
    return [{ label: 'All Departments', value: 'ALL' }, ...depts.map((d) => ({ label: d, value: d }))];
  }

  get designationOptions(): Array<{ label: string; value: string }> {
    const list = this.overview?.filterOptions?.designations || [];
    return [{ label: 'All Designations', value: 'ALL' }, ...list.map((d) => ({ label: d, value: d }))];
  }

  get employmentStatusOptions(): Array<{ label: string; value: string }> {
    const list = this.overview?.filterOptions?.employmentStatuses || [];
    return [{ label: 'All Employment Status', value: 'ALL' }, ...list.map((d) => ({ label: d, value: d }))];
  }

  get structureOptions(): Array<{ label: string; value: number }> {
    return (this.overview?.structures || []).map((s) => ({
      label: `${s.name} (${s.country_code})`,
      value: s.id,
    }));
  }

  get canManagePayroll(): boolean {
    const role = (this.authService.selectedRoleId() || '').toUpperCase();
    return !role.includes('APPROVER') || role.includes('HR') || role.includes('ADMIN') || role.includes('PAYROLL_ADMIN');
  }

  get canApprovePayroll(): boolean {
    const role = (this.authService.selectedRoleId() || '').toUpperCase();
    return (
      role.includes('APPROVER') ||
      role.includes('HR_ADMIN') ||
      role.includes('HRADMIN') ||
      role.includes('PAYROLL') ||
      role.includes('ADMIN')
    );
  }

  get filteredEmployees(): SalaryPreparationEmployeeRow[] {
    const q = this.searchTerm.trim().toLowerCase();
    return this.employees.filter((emp) => {
      if (this.selectedDepartment !== 'ALL' && emp.department !== this.selectedDepartment) return false;
      if (this.selectedDesignation !== 'ALL' && emp.designation !== this.selectedDesignation) return false;
      if (
        this.selectedEmploymentStatus !== 'ALL' &&
        (emp.employment_status || '').toUpperCase() !== this.selectedEmploymentStatus.toUpperCase()
      ) {
        return false;
      }
      if (this.selectedSalaryStatus !== 'ALL') {
        if (
          this.selectedSalaryStatus === 'CONFIGURED' &&
          !['CONFIGURED', 'ON_HOLD'].includes(emp.salary_config_status)
        ) {
          return false;
        }
        if (this.selectedSalaryStatus === 'NOT_CONFIGURED' && emp.salary_config_status !== 'NOT_CONFIGURED') return false;
        if (this.selectedSalaryStatus === 'PENDING_SETUP' && emp.salary_config_status !== 'PENDING_SETUP') return false;
        if (this.selectedSalaryStatus === 'ON_HOLD' && emp.salary_config_status !== 'ON_HOLD') return false;
      }
      if (!q) return true;
      return `${emp.full_name} ${emp.employee_code} ${emp.department} ${emp.designation} ${emp.reporting_manager_name || ''}`
        .toLowerCase()
        .includes(q);
    });
  }

  // ---------------- DATA LOADING ----------------
  loadOverview(): void {
    this.loading = true;
    this.errorMessage = null;
    this.cdr.markForCheck();

    this.payrollService
      .getSalaryPreparation(this.selectedMonth, this.selectedYear, {
        includeInactive: this.includeInactive,
      })
      .subscribe({
        next: (res) => {
          this.loading = false;
          if (res?.success && res.data) {
            this.overview = res.data;
            this.employees = res.data.employees || [];
          } else {
            this.overview = null;
            this.employees = [];
          }
          this.cdr.markForCheck();
        },
        error: (err) => {
          this.loading = false;
          this.errorMessage = err?.error?.message || 'Failed to load Employee Salary Preparation data.';
          this.messageService.add({ severity: 'error', summary: 'Error', detail: this.errorMessage || 'Load failed' });
          this.cdr.markForCheck();
        },
      });
  }

  onPeriodChange(): void {
    this.showDetailDrawer = false;
    this.loadOverview();
  }

  resetFilters(): void {
    this.searchTerm = '';
    this.selectedDepartment = 'ALL';
    this.selectedDesignation = 'ALL';
    this.selectedEmploymentStatus = 'ALL';
    this.selectedSalaryStatus = 'ALL';
    this.cdr.markForCheck();
  }

  quickFilterSalaryStatus(status: 'ALL' | 'CONFIGURED' | 'NOT_CONFIGURED'): void {
    this.selectedSalaryStatus = this.selectedSalaryStatus === status ? 'ALL' : status;
    this.cdr.markForCheck();
  }

  // ---------------- SALARY CONFIGURATION & REVISION DRAWER ----------------
  openConfigDrawer(emp: SalaryPreparationEmployeeRow, mode: 'CONFIGURE' | 'EDIT' | 'REVISION'): void {
    this.configEmployee = emp;
    this.configMode = mode;
    this.previewBreakup = null;
    this.useCustomComponents = false;

    const defaultStructId = emp.structure_id || this.overview?.structures?.[0]?.id || null;
    const annual =
      emp.annual_ctc > 0
        ? emp.annual_ctc
        : emp.onboarding_offered_ctc > 0
          ? emp.onboarding_offered_ctc
          : emp.monthly_ctc > 0
            ? Number((emp.monthly_ctc * 12).toFixed(2))
            : 0;
    const monthly =
      emp.monthly_ctc > 0
        ? emp.monthly_ctc
        : annual > 0
          ? Number((annual / 12).toFixed(2))
          : 0;

    this.entryMode = annual > 0 && emp.onboarding_offered_ctc > 0 && emp.salary_config_status === 'PENDING_SETUP'
      ? 'ANNUAL'
      : 'MONTHLY';

    const defaultEffective =
      mode === 'REVISION'
        ? new Date().toISOString().split('T')[0]
        : (emp.effective_from ? String(emp.effective_from).slice(0, 10) : (emp.joining_date ? String(emp.joining_date).slice(0, 10) : new Date().toISOString().split('T')[0]));

    this.salaryConfigForm.reset({
      structure_id: defaultStructId,
      monthly_salary: monthly,
      annual_ctc: annual,
      basic_salary: emp.basic_salary || 0,
      hra_amount: emp.hra_amount || 0,
      conveyance_amount: emp.conveyance_amount || 0,
      special_allowance: emp.special_allowance || 0,
      other_earnings: 0,
      bonus_amount: emp.bonus_amount || 0,
      variable_pay: emp.variable_pay || 0,
      employee_deductions: 0,
      effective_from: defaultEffective,
      revision_type: mode === 'REVISION' ? 'INCREMENT' : (emp.assignment_id && emp.salary_status !== 'PENDING' ? 'REVISION' : 'INITIAL'),
      reason:
        mode === 'REVISION'
          ? 'Annual salary increment / revision'
          : emp.salary_config_status === 'PENDING_SETUP'
            ? 'Confirmed onboarding salary configuration'
            : 'Employee salary structure configuration',
      tax_regime: emp.tax_regime || (this.isIndiaCompany ? 'NEW' : 'NONE'),
      pf_opted: this.isIndiaCompany ? emp.pf_opted : false,
      esi_applicable: this.isIndiaCompany ? emp.esi_applicable : false,
      pt_applicable: this.isIndiaCompany ? emp.pt_applicable : false,
    });

    this.showConfigDrawer = true;
    this.cdr.markForCheck();

    if (monthly > 0 || annual > 0) {
      this.requestLiveBreakupPreview();
    }
  }

  setEntryMode(mode: 'MONTHLY' | 'ANNUAL'): void {
    this.entryMode = mode;
    if (mode === 'MONTHLY') {
      const ann = Number(this.salaryConfigForm.value.annual_ctc || 0);
      if (ann > 0) {
        this.salaryConfigForm.patchValue({ monthly_salary: Number((ann / 12).toFixed(2)) }, { emitEvent: false });
      }
    } else {
      const mon = Number(this.salaryConfigForm.value.monthly_salary || 0);
      if (mon > 0) {
        this.salaryConfigForm.patchValue({ annual_ctc: Number((mon * 12).toFixed(2)) }, { emitEvent: false });
      }
    }
    this.cdr.markForCheck();
    this.requestLiveBreakupPreview();
  }

  onMonthlySalaryInput(): void {
    const mon = Number(this.salaryConfigForm.value.monthly_salary || 0);
    const ann = mon > 0 ? Number((mon * 12).toFixed(2)) : 0;
    this.salaryConfigForm.patchValue({ annual_ctc: ann }, { emitEvent: false });
    this.requestLiveBreakupPreview();
  }

  onAnnualCtcInput(): void {
    const ann = Number(this.salaryConfigForm.value.annual_ctc || 0);
    const mon = ann > 0 ? Number((ann / 12).toFixed(2)) : 0;
    this.salaryConfigForm.patchValue({ monthly_salary: mon }, { emitEvent: false });
    this.requestLiveBreakupPreview();
  }

  toggleCustomComponents(enabled: boolean): void {
    this.useCustomComponents = enabled;
    if (enabled && this.previewBreakup) {
      const findAmt = (code: string) =>
        this.previewBreakup?.earnings.find((e) => e.code.toUpperCase() === code)?.monthly_amount || 0;
      this.salaryConfigForm.patchValue({
        basic_salary: this.previewBreakup.basic_salary || findAmt('BASIC'),
        hra_amount: findAmt('HRA'),
        conveyance_amount: findAmt('CONVEYANCE'),
        special_allowance: findAmt('SPECIAL_ALLOWANCE'),
        other_earnings: findAmt('OTHER_ALLOWANCE'),
        bonus_amount: findAmt('BONUS'),
        variable_pay: findAmt('PERFORMANCE_PAY'),
      });
    }
    this.cdr.markForCheck();
    this.requestLiveBreakupPreview();
  }

  private buildSalaryConfigPayload(): Record<string, any> {
    const v = this.salaryConfigForm.value;
    const payload: Record<string, any> = {
      structure_id: v.structure_id,
      input_mode: this.entryMode,
      monthly_ctc: Number(v.monthly_salary || 0),
      annual_ctc: Number(v.annual_ctc || 0),
      effective_from: v.effective_from,
      revision_type: v.revision_type,
      reason: v.reason,
      tax_regime: this.isIndiaCompany ? v.tax_regime || 'NEW' : 'NONE',
      pf_opted: this.isIndiaCompany ? Boolean(v.pf_opted) : false,
      esi_applicable: this.isIndiaCompany ? Boolean(v.esi_applicable) : false,
      pt_applicable: this.isIndiaCompany ? Boolean(v.pt_applicable) : false,
      month: this.selectedMonth,
    };

    if (this.useCustomComponents) {
      payload['component_overrides'] = {
        basic_salary: Number(v.basic_salary || 0),
        hra_amount: Number(v.hra_amount || 0),
        conveyance_amount: Number(v.conveyance_amount || 0),
        special_allowance: Number(v.special_allowance || 0),
        other_earnings: Number(v.other_earnings || 0),
        bonus_amount: Number(v.bonus_amount || 0),
        variable_pay: Number(v.variable_pay || 0),
        employee_deductions: Number(v.employee_deductions || 0),
        auto_balance_special: false,
      };
      const sumMonthly =
        Number(v.basic_salary || 0) +
        Number(v.hra_amount || 0) +
        Number(v.conveyance_amount || 0) +
        Number(v.special_allowance || 0) +
        Number(v.other_earnings || 0) +
        Number(v.bonus_amount || 0) +
        Number(v.variable_pay || 0);
      if (sumMonthly > 0) {
        payload['monthly_ctc'] = sumMonthly;
        payload['annual_ctc'] = Number((sumMonthly * 12).toFixed(2));
      }
    }
    return payload;
  }

  requestLiveBreakupPreview(): void {
    const payload = this.buildSalaryConfigPayload();
    if (Number(payload['monthly_ctc'] || 0) <= 0 && Number(payload['annual_ctc'] || 0) <= 0) {
      this.previewBreakup = null;
      this.cdr.markForCheck();
      return;
    }
    this.previewingBreakup = true;
    this.cdr.markForCheck();
    this.payrollService.previewSalaryBreakup(payload).subscribe({
      next: (res) => {
        this.previewingBreakup = false;
        this.previewBreakup = res?.data || null;
        this.cdr.markForCheck();
      },
      error: () => {
        this.previewingBreakup = false;
        this.cdr.markForCheck();
      },
    });
  }

  saveSalaryConfiguration(): void {
    if (!this.configEmployee) return;
    const payload = this.buildSalaryConfigPayload();
    if (Number(payload['monthly_ctc'] || 0) <= 0 && Number(payload['annual_ctc'] || 0) <= 0) {
      this.messageService.add({
        severity: 'warn',
        summary: 'Validation Required',
        detail: 'Please enter a valid Monthly Salary or Annual CTC greater than zero.',
      });
      return;
    }
    if (!payload['effective_from']) {
      this.messageService.add({
        severity: 'warn',
        summary: 'Validation Required',
        detail: 'Effective From Date is mandatory.',
      });
      return;
    }
    if (this.configMode === 'REVISION' && !String(payload['reason'] || '').trim()) {
      this.messageService.add({
        severity: 'warn',
        summary: 'Validation Required',
        detail: 'Please enter a revision reason for audit history.',
      });
      return;
    }

    this.savingConfig = true;
    this.cdr.markForCheck();

    const request$ =
      this.configMode === 'EDIT'
        ? this.payrollService.updateEmployeeSalary(this.configEmployee.employee_id, payload)
        : this.payrollService.assignEmployeeSalary(this.configEmployee.employee_id, payload);

    request$.subscribe({
      next: (res) => {
        this.savingConfig = false;
        if (res?.success) {
          this.showConfigDrawer = false;
          this.messageService.add({
            severity: 'success',
            summary: this.configMode === 'REVISION' ? 'Salary Revised' : 'Salary Saved',
            detail: res.message || `Salary configuration saved for ${this.configEmployee?.full_name}.`,
          });
          this.loadOverview();
        }
        this.cdr.markForCheck();
      },
      error: (err) => {
        this.savingConfig = false;
        this.messageService.add({
          severity: 'error',
          summary: 'Save Failed',
          detail: err?.error?.message || 'Unable to save employee salary configuration.',
        });
        this.cdr.markForCheck();
      },
    });
  }

  // ---------------- DETAIL, ATTENDANCE & SALARY HISTORY DRAWER ----------------
  openDetailDrawer(emp: SalaryPreparationEmployeeRow, tab: 'overview' | 'attendance' | 'history' = 'overview'): void {
    this.detailEmployee = emp;
    this.detailTab = tab;
    this.employeeDetail = null;
    this.showDetailDrawer = true;
    this.detailLoading = true;
    this.cdr.markForCheck();

    this.payrollService
      .getSalaryPreparationEmployeeDetail(emp.employee_id, this.selectedMonth, this.selectedYear)
      .subscribe({
        next: (res) => {
          this.detailLoading = false;
          this.employeeDetail = res?.data || null;
          this.cdr.markForCheck();
        },
        error: (err) => {
          this.detailLoading = false;
          this.messageService.add({
            severity: 'error',
            summary: 'Error',
            detail: err?.error?.message || 'Failed to load employee salary details.',
          });
          this.cdr.markForCheck();
        },
      });
  }

  // ---------------- HOLD / RELEASE SALARY ----------------
  openHoldModal(emp: SalaryPreparationEmployeeRow): void {
    if (!emp.assignment_id) {
      this.messageService.add({
        severity: 'warn',
        summary: 'Salary Not Configured',
        detail: 'Configure employee salary first before placing it on hold.',
      });
      return;
    }
    this.holdEmployee = emp;
    this.holdAction = emp.is_on_hold ? 'RELEASE' : 'HOLD';
    this.holdReason = '';
    this.showHoldModal = true;
    this.cdr.markForCheck();
  }

  submitHoldRelease(): void {
    if (!this.holdEmployee) return;
    if (this.holdAction === 'HOLD' && !this.holdReason.trim()) {
      this.messageService.add({ severity: 'warn', summary: 'Required', detail: 'Please provide a reason to hold salary.' });
      return;
    }
    this.savingHold = true;
    this.cdr.markForCheck();
    this.payrollService
      .holdOrReleaseEmployeeSalary(this.holdEmployee.employee_id, this.holdAction, this.holdReason)
      .subscribe({
        next: (res) => {
          this.savingHold = false;
          this.showHoldModal = false;
          this.messageService.add({
            severity: 'success',
            summary: this.holdAction === 'HOLD' ? 'Salary Held' : 'Salary Released',
            detail: res?.message || 'Salary status updated.',
          });
          this.loadOverview();
          this.cdr.markForCheck();
        },
        error: (err) => {
          this.savingHold = false;
          this.messageService.add({ severity: 'error', summary: 'Error', detail: err?.error?.message || 'Failed to update hold status.' });
          this.cdr.markForCheck();
        },
      });
  }

  // ---------------- PERMITTED ADJUSTMENTS & LOP OVERRIDE ----------------
  openAdjustmentModal(emp: SalaryPreparationEmployeeRow): void {
    if (this.isRunLocked) {
      this.messageService.add({
        severity: 'warn',
        summary: 'Payroll Locked',
        detail: `Payroll run ${this.activeRun?.run_code} is '${this.activeRun?.status}' and cannot be modified directly.`,
      });
      return;
    }
    this.adjustmentEmployee = emp;
    this.editLopDays = Number(emp.lop_days || 0);
    this.editOvertimeHours = Number(emp.attendance?.['overtime_hours'] || 0);
    this.editRemarks = '';
    this.newAdjType = 'BONUS';
    this.newAdjTitle = '';
    this.newAdjAmount = 0;
    this.newAdjReason = '';
    this.showAdjustmentModal = true;
    this.cdr.markForCheck();
  }

  saveEmployeeLopOverride(): void {
    if (!this.adjustmentEmployee || !this.activeRun) {
      this.messageService.add({
        severity: 'info',
        summary: 'Generate Draft First',
        detail: 'Click "Generate Payroll" to create a draft payroll run before editing LOP overrides.',
      });
      return;
    }
    this.savingAdjustment = true;
    this.cdr.markForCheck();
    this.payrollService
      .updateRunEmployeeInputs(this.activeRun.id, this.adjustmentEmployee.employee_id, {
        lop_days: this.editLopDays,
        overtime_hours: this.editOvertimeHours,
        remarks: this.editRemarks,
      })
      .subscribe({
        next: (res) => {
          this.savingAdjustment = false;
          if (res?.success) {
            this.showAdjustmentModal = false;
            this.messageService.add({ severity: 'success', summary: 'Updated', detail: 'Employee LOP & payroll inputs recalculated.' });
            this.loadOverview();
          }
          this.cdr.markForCheck();
        },
        error: (err) => {
          this.savingAdjustment = false;
          this.messageService.add({ severity: 'error', summary: 'Error', detail: err?.error?.message || 'Could not update payroll inputs.' });
          this.cdr.markForCheck();
        },
      });
  }

  addOneTimeAdjustment(): void {
    if (!this.adjustmentEmployee) return;
    if (!this.newAdjTitle.trim() || !this.newAdjReason.trim() || Number(this.newAdjAmount || 0) <= 0) {
      this.messageService.add({
        severity: 'warn',
        summary: 'Validation Required',
        detail: 'Title, positive amount, and reason are required for a payroll adjustment.',
      });
      return;
    }
    const meta = this.adjustmentTypeOptions.find((o) => o.value === this.newAdjType);
    this.savingAdjustment = true;
    this.cdr.markForCheck();
    this.payrollService
      .createAdjustment({
        employee_id: this.adjustmentEmployee.employee_id,
        month: this.selectedMonth,
        year: this.selectedYear,
        adjustment_type: this.newAdjType,
        category: meta?.category || 'EARNING',
        title: this.newAdjTitle.trim(),
        amount: Number(this.newAdjAmount),
        reason: this.newAdjReason.trim(),
      })
      .subscribe({
        next: (res) => {
          this.savingAdjustment = false;
          if (res?.success) {
            this.showAdjustmentModal = false;
            this.messageService.add({
              severity: 'success',
              summary: 'Adjustment Added',
              detail: 'Adjustment saved and included in monthly payroll calculation.',
            });
            this.loadOverview();
          }
          this.cdr.markForCheck();
        },
        error: (err) => {
          this.savingAdjustment = false;
          this.messageService.add({ severity: 'error', summary: 'Error', detail: err?.error?.message || 'Failed to add adjustment.' });
          this.cdr.markForCheck();
        },
      });
  }

  // ---------------- ENTERPRISE MONTHLY PAYROLL WORKFLOW ----------------
  generateMonthlyPayroll(): void {
    if (this.isRunLocked) {
      this.messageService.add({
        severity: 'warn',
        summary: 'Locked Period',
        detail: `Payroll run ${this.activeRun?.run_code} is already '${this.activeRun?.status}'. Duplicate generation is blocked.`,
      });
      return;
    }
    this.workflowBusy = true;
    this.cdr.markForCheck();
    this.payrollService
      .createOrRecalculateRun({
        month: this.selectedMonth,
        year: this.selectedYear,
        runId: this.activeRun?.id,
      })
      .subscribe({
        next: (res) => {
          this.workflowBusy = false;
          if (res?.success) {
            this.messageService.add({
              severity: 'success',
              summary: 'Payroll Draft Generated',
              detail: res.message || 'Monthly payroll calculated and saved as Draft.',
            });
            this.loadOverview();
          }
          this.cdr.markForCheck();
        },
        error: (err) => {
          this.workflowBusy = false;
          this.messageService.add({
            severity: 'error',
            summary: 'Payroll Generation Failed',
            detail: err?.error?.message || 'Could not generate monthly payroll run.',
          });
          this.cdr.markForCheck();
        },
      });
  }

  submitRunForApproval(): void {
    if (!this.activeRun) return;
    this.workflowBusy = true;
    this.cdr.markForCheck();
    this.payrollService.submitPayrollRun(this.activeRun.id, 'Submitted from Employee Salary Preparation').subscribe({
      next: (res) => {
        this.workflowBusy = false;
        this.messageService.add({ severity: 'success', summary: 'Submitted', detail: res?.message || 'Payroll submitted for approval.' });
        this.loadOverview();
        this.cdr.markForCheck();
      },
      error: (err) => {
        this.workflowBusy = false;
        this.messageService.add({ severity: 'error', summary: 'Error', detail: err?.error?.message || 'Submission failed.' });
        this.cdr.markForCheck();
      },
    });
  }

  openDecisionModal(action: 'APPROVE' | 'REJECT'): void {
    this.decisionAction = action;
    this.decisionRemarks = '';
    this.showDecisionModal = true;
    this.cdr.markForCheck();
  }

  submitApprovalDecision(): void {
    if (!this.activeRun) return;
    if (this.decisionAction === 'REJECT' && !this.decisionRemarks.trim()) {
      this.messageService.add({ severity: 'warn', summary: 'Remarks Required', detail: 'Please enter a rejection reason.' });
      return;
    }
    this.workflowBusy = true;
    this.cdr.markForCheck();
    const call$ =
      this.decisionAction === 'APPROVE'
        ? this.payrollService.approvePayrollRun(this.activeRun.id, this.decisionRemarks || 'Approved by Payroll Approver')
        : this.payrollService.rejectPayrollRun(this.activeRun.id, this.decisionRemarks.trim());

    call$.subscribe({
      next: (res) => {
        this.workflowBusy = false;
        this.showDecisionModal = false;
        this.messageService.add({
          severity: 'success',
          summary: this.decisionAction === 'APPROVE' ? 'Payroll Approved' : 'Payroll Rejected',
          detail: res?.message || 'Payroll approval decision recorded.',
        });
        this.loadOverview();
        this.cdr.markForCheck();
      },
      error: (err) => {
        this.workflowBusy = false;
        this.messageService.add({ severity: 'error', summary: 'Action Failed', detail: err?.error?.message || 'Unable to process approval decision.' });
        this.cdr.markForCheck();
      },
    });
  }

  openConfirmPaymentModal(): void {
    if (!this.activeRun) return;
    this.paymentDate = new Date().toISOString().split('T')[0];
    this.paymentMode = 'BANK_TRANSFER';
    this.paymentReference = `UTR-${this.activeRun.run_code}`;
    this.paymentNotes = '';
    this.showPaymentModal = true;
    this.cdr.markForCheck();
  }

  submitConfirmPayment(): void {
    if (!this.activeRun) return;
    this.confirmingPayment = true;
    this.cdr.markForCheck();
    this.payrollService
      .confirmPayrollPayment(this.activeRun.id, {
        payment_date: this.paymentDate,
        payment_mode: this.paymentMode,
        payment_reference: this.paymentReference,
        notes: this.paymentNotes,
      })
      .subscribe({
        next: (res) => {
          this.confirmingPayment = false;
          this.showPaymentModal = false;
          this.messageService.add({
            severity: 'success',
            summary: 'Payment Confirmed',
            detail: res?.message || 'Payroll marked as Paid and employee payslips updated.',
          });
          this.loadOverview();
          this.cdr.markForCheck();
        },
        error: (err) => {
          this.confirmingPayment = false;
          this.messageService.add({ severity: 'error', summary: 'Error', detail: err?.error?.message || 'Payment confirmation failed.' });
          this.cdr.markForCheck();
        },
      });
  }

  // ---------------- PAYSLIPS & EXPORTS ----------------
  viewPayslip(payslipId: number | null, payslipNumber = ''): void {
    if (!payslipId) {
      this.messageService.add({
        severity: 'info',
        summary: 'Payslip Not Generated Yet',
        detail: 'Generate, submit, and approve the monthly payroll run to generate official payslips.',
      });
      return;
    }
    this.activePayslipId = payslipId;
    this.activePayslipNumber = payslipNumber;
    this.payrollService.getPayslipDetail(payslipId).subscribe({
      next: (res) => {
        this.payslipSnapshot = res?.data?.snapshot || null;
        this.showPayslipModal = true;
        this.cdr.markForCheck();
      },
      error: (err) => {
        this.messageService.add({ severity: 'error', summary: 'Error', detail: err?.error?.message || 'Could not load payslip.' });
      },
    });
  }

  downloadPayslipPdf(payslipId: number | null, fallbackName = 'Payslip'): void {
    if (!payslipId) {
      this.messageService.add({
        severity: 'info',
        summary: 'Payslip Not Available',
        detail: 'Official PDF payslips become downloadable once the monthly payroll is approved.',
      });
      return;
    }
    this.payrollService.downloadPayslipPdf(payslipId).subscribe({
      next: (blob) => {
        saveAs(blob, `${fallbackName || 'Payslip'}.pdf`);
        this.messageService.add({ severity: 'success', summary: 'Downloaded', detail: 'Official PDF payslip downloaded.' });
      },
      error: (err) => {
        this.messageService.add({ severity: 'error', summary: 'Error', detail: err?.error?.message || 'Failed to download payslip PDF.' });
      },
    });
  }

  downloadBulkPayslips(): void {
    this.payrollService
      .downloadBulkPayslipsPdf({
        runId: this.activeRun?.id,
        month: this.selectedMonth,
        year: this.selectedYear,
      })
      .subscribe({
        next: (blob) => {
          const monthName = this.months.find((m) => m.value === this.selectedMonth)?.label || String(this.selectedMonth);
          saveAs(blob, `StaffHub_Bulk_Payslips_${monthName}_${this.selectedYear}.pdf`);
          this.messageService.add({ severity: 'success', summary: 'Downloaded', detail: 'Bulk employee payslips PDF downloaded.' });
        },
        error: (err) => {
          this.messageService.add({
            severity: 'error',
            summary: 'Bulk Download Unavailable',
            detail: err?.error?.message || 'Approve the monthly payroll run first to generate payslips.',
          });
        },
      });
  }

  exportSalaryPreparationPdf(): void {
    const rows = this.filteredEmployees;
    if (!rows.length) {
      this.messageService.add({ severity: 'warn', summary: 'No Data', detail: 'No employee salary rows to export.' });
      return;
    }
    const doc = new jsPDF('l', 'mm', 'a4');
    const monthName = this.months.find((m) => m.value === this.selectedMonth)?.label || '';

    doc.setFontSize(15);
    doc.text('StaffHub — Monthly Employee Salary Preparation Ledger', 14, 14);
    doc.setFontSize(9);
    doc.text(
      `Period: ${monthName} ${this.selectedYear}  |  Employees: ${rows.length}  |  Currency: ${this.currencyCode}`,
      14,
      20
    );

    const head = [[
      'Code', 'Employee', 'Dept', 'Monthly CTC', 'Basic', 'HRA', 'Other Allw.',
      'Earnings', 'Deductions', 'Net', 'Days', 'Paid', 'LOP', 'Per Day', 'Payable', 'Paid Amt', 'Pending', 'Status',
    ]];
    const body = rows.map((e) => [
      e.employee_code,
      e.full_name,
      e.department,
      e.monthly_ctc.toFixed(0),
      e.basic_salary.toFixed(0),
      e.hra_amount.toFixed(0),
      e.other_allowances.toFixed(0),
      e.total_earnings.toFixed(0),
      e.total_deductions.toFixed(0),
      e.monthly_net_salary.toFixed(0),
      String(e.total_days),
      String(e.paid_days),
      String(e.lop_days),
      e.per_day_salary.toFixed(2),
      e.payable_salary.toFixed(2),
      e.paid_amount.toFixed(2),
      e.pending_amount.toFixed(2),
      e.payroll_status,
    ]);

    autoTable(doc, {
      startY: 25,
      head,
      body,
      theme: 'grid',
      styles: { fontSize: 6.5, cellPadding: 2 },
      headStyles: { fillColor: [30, 41, 59], textColor: [255, 255, 255], fontStyle: 'bold' },
    });

    const finalY = (doc as any).lastAutoTable?.finalY || 120;
    doc.setFontSize(8.5);
    doc.text(
      `Total Monthly Salary: ${this.currencyCode} ${this.summary.totalMonthlySalary.toFixed(2)}  |  Payable: ${this.summary.totalPayableAmount.toFixed(2)}  |  Paid: ${this.summary.totalPaidAmount.toFixed(2)}  |  Pending: ${this.summary.totalPendingAmount.toFixed(2)}`,
      14,
      finalY + 8
    );
    doc.save(`Employee_Salary_Preparation_${monthName}_${this.selectedYear}.pdf`);
  }

  // ---------------- UI HELPERS ----------------
  getInitials(name: string): string {
    const parts = (name || 'E').trim().split(/\s+/);
    return ((parts[0]?.[0] || '') + (parts[1]?.[0] || '')).toUpperCase() || 'E';
  }

  statusBadgeClass(status: string): string {
    const s = (status || '').toLowerCase();
    if (s === 'paid') return 'bg-emerald-100 text-emerald-800 border-emerald-200';
    if (s === 'approved') return 'bg-teal-100 text-teal-800 border-teal-200';
    if (s === 'pending approval') return 'bg-indigo-100 text-indigo-800 border-indigo-200';
    if (s === 'draft' || s === 'ready') return 'bg-sky-100 text-sky-800 border-sky-200';
    if (s === 'pending setup') return 'bg-amber-100 text-amber-800 border-amber-200';
    if (s === 'on hold' || s === 'rejected') return 'bg-rose-100 text-rose-800 border-rose-200';
    if (s === 'salary not configured') return 'bg-orange-100 text-orange-800 border-orange-200';
    return 'bg-slate-100 text-slate-700 border-slate-200';
  }

  prorationLabel(reason: string | null): string {
    if (reason === 'JOINING_MONTH') return 'Joined Mid-Month (Prorated)';
    if (reason === 'EXIT_MONTH') return 'Exited Mid-Month (Prorated)';
    if (reason === 'JOINING_AND_EXIT_MONTH') return 'Join & Exit Prorated';
    if (reason === 'NOT_JOINED_YET') return 'Joins After Period';
    if (reason === 'EXITED_BEFORE_MONTH') return 'Exited Before Period';
    return '';
  }
}
