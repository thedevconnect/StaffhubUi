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
import { StatutoryPolicy } from '../../shared/models/payroll.model';

@Component({
  selector: 'app-payroll-settings',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    ReactiveFormsModule,
    BreadcrumbModule,
    ButtonModule,
    DialogModule,
    TableModule,
    ToastModule,
  ],
  providers: [MessageService],
  templateUrl: './payroll-settings.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PayrollSettingsComponent implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly payrollService = inject(PayrollService);
  private readonly messageService = inject(MessageService);
  private readonly cdr = inject(ChangeDetectorRef);

  breadcrumbItems = [
    { label: 'Payroll', icon: 'pi pi-money-bill', routerLink: '/payroll/payroll-dashboard' },
    { label: 'Payroll Settings' },
  ];

  loading = false;
  savingSettings = false;
  savingPolicy = false;
  policies: StatutoryPolicy[] = [];
  policySearch = '';
  countryFilter = 'ALL';

  showPolicyModal = false;
  editingPolicyId: number | null = null;
  policyRulesText = '{}';

  countries = [
    { label: 'India (IN - INR)', value: 'IN', currency: 'INR', symbol: '₹', fyStart: 4 },
    { label: 'United Arab Emirates (AE - AED)', value: 'AE', currency: 'AED', symbol: 'AED', fyStart: 1 },
    { label: 'United States (US - USD)', value: 'US', currency: 'USD', symbol: '$', fyStart: 1 },
    { label: 'United Kingdom (UK - GBP)', value: 'UK', currency: 'GBP', symbol: '£', fyStart: 4 },
    { label: 'Singapore (SG - SGD)', value: 'SG', currency: 'SGD', symbol: 'S$', fyStart: 1 },
  ];

  indianStates = ['MH', 'KA', 'DL', 'UP', 'TN', 'GJ', 'WB', 'TS', 'RJ', 'HR'];
  allWeekDays = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

  settingsForm = this.fb.group({
    country_code: ['IN', Validators.required],
    state_code: ['MH'],
    currency_code: ['INR', Validators.required],
    currency_symbol: ['₹', Validators.required],
    payroll_frequency: ['MONTHLY'],
    cycle_start_day: [1, [Validators.required, Validators.min(1), Validators.max(28)]],
    cycle_end_day: [31, [Validators.required, Validators.min(28), Validators.max(31)]],
    payment_day: [1, [Validators.required, Validators.min(1), Validators.max(31)]],
    day_count_basis: ['CALENDAR_DAYS', Validators.required],
    fixed_divisor_days: [30, [Validators.required, Validators.min(1), Validators.max(31)]],
    working_days_per_week: [6, [Validators.required, Validators.min(1), Validators.max(7)]],
    weekly_off_days: [['Sunday']],
    integrate_attendance: [true],
    integrate_leaves: [true],
    integrate_holidays: [true],
    include_weekly_offs_paid: [true],
    lop_calculation_basis: ['GROSS'],
    half_day_deduction_factor: [0.5, [Validators.min(0), Validators.max(1)]],
    late_coming_enabled: [false],
    late_marks_per_day_deduction: [3, [Validators.min(1), Validators.max(30)]],
    late_deduction_factor: [0.5, [Validators.min(0), Validators.max(2)]],
    overtime_enabled: [false],
    overtime_rate_multiplier: [1.5, [Validators.min(1), Validators.max(5)]],
    standard_daily_hours: [8, [Validators.min(1), Validators.max(16)]],
    arrear_calculation_enabled: [true],
    rounding_mode: ['NEAREST_RUPEE'],
    require_approval: [true],
    allow_self_approval: [true],
    auto_generate_payslip_on_approval: [true],
    financial_year_start_month: [4],
  });

  policyForm = this.fb.group({
    policy_code: ['PF', Validators.required],
    policy_name: ['', Validators.required],
    country_code: ['IN', Validators.required],
    state_code: [''],
    financial_year: ['2026-27', Validators.required],
    effective_from: [new Date().toISOString().split('T')[0], Validators.required],
    effective_to: [''],
    is_active: [true],
    notes: [''],
  });

  ngOnInit(): void {
    this.loadSettings();
  }

  loadSettings(): void {
    this.loading = true;
    this.cdr.markForCheck();
    this.payrollService.getSettingsAndPolicies().subscribe({
      next: (res) => {
        this.loading = false;
        if (res?.success && res.data) {
          const s = res.data.settings;
          this.settingsForm.patchValue({
            ...s,
            integrate_attendance: Boolean(Number(s.integrate_attendance)),
            integrate_leaves: Boolean(Number(s.integrate_leaves)),
            integrate_holidays: Boolean(Number(s.integrate_holidays)),
            include_weekly_offs_paid: Boolean(Number(s.include_weekly_offs_paid)),
            late_coming_enabled: Boolean(Number(s.late_coming_enabled)),
            overtime_enabled: Boolean(Number(s.overtime_enabled)),
            arrear_calculation_enabled: Boolean(Number(s.arrear_calculation_enabled)),
            require_approval: Boolean(Number(s.require_approval)),
            allow_self_approval: Boolean(Number(s.allow_self_approval)),
            auto_generate_payslip_on_approval: Boolean(Number(s.auto_generate_payslip_on_approval)),
            weekly_off_days: Array.isArray(s.weekly_off_days) ? s.weekly_off_days : ['Sunday'],
          } as any);
          this.policies = res.data.policies || [];
        }
        this.cdr.markForCheck();
      },
      error: (err) => {
        this.loading = false;
        this.messageService.add({ severity: 'error', summary: 'Error', detail: err?.error?.message || 'Failed to load payroll settings' });
        this.cdr.markForCheck();
      },
    });
  }

  onCountryChange(): void {
    const code = this.settingsForm.value.country_code;
    const found = this.countries.find((c) => c.value === code);
    if (found) {
      this.settingsForm.patchValue({
        currency_code: found.currency,
        currency_symbol: found.symbol,
        financial_year_start_month: found.fyStart,
        state_code: code === 'IN' ? (this.settingsForm.value.state_code || 'MH') : '',
      });
    }
  }

  toggleWeeklyOff(day: string): void {
    const current = [...(this.settingsForm.value.weekly_off_days || [])];
    const idx = current.indexOf(day);
    if (idx >= 0) current.splice(idx, 1);
    else current.push(day);
    this.settingsForm.patchValue({ weekly_off_days: current, working_days_per_week: Math.max(1, 7 - current.length) });
  }

  isWeeklyOff(day: string): boolean {
    return (this.settingsForm.value.weekly_off_days || []).includes(day);
  }

  saveSettings(): void {
    if (this.settingsForm.invalid) {
      this.settingsForm.markAllAsTouched();
      this.messageService.add({ severity: 'warn', summary: 'Validation', detail: 'Please fix invalid payroll configuration values.' });
      return;
    }
    this.savingSettings = true;
    this.cdr.markForCheck();
    this.payrollService.saveSettings(this.settingsForm.value as any).subscribe({
      next: (res) => {
        this.savingSettings = false;
        if (res?.success) {
          this.messageService.add({ severity: 'success', summary: 'Saved', detail: 'Payroll configuration updated successfully.' });
        }
        this.cdr.markForCheck();
      },
      error: (err) => {
        this.savingSettings = false;
        this.messageService.add({ severity: 'error', summary: 'Error', detail: err?.error?.message || 'Failed to save settings.' });
        this.cdr.markForCheck();
      },
    });
  }

  get filteredPolicies(): StatutoryPolicy[] {
    const q = this.policySearch.trim().toLowerCase();
    return this.policies.filter((p) => {
      if (this.countryFilter !== 'ALL' && p.country_code !== this.countryFilter) return false;
      if (!q) return true;
      return `${p.policy_code} ${p.policy_name} ${p.country_code} ${p.state_code || ''} ${p.financial_year}`.toLowerCase().includes(q);
    });
  }

  openPolicyModal(policy?: StatutoryPolicy): void {
    if (policy) {
      this.editingPolicyId = policy.id;
      this.policyForm.patchValue({
        policy_code: policy.policy_code,
        policy_name: policy.policy_name,
        country_code: policy.country_code,
        state_code: policy.state_code || '',
        financial_year: policy.financial_year,
        effective_from: String(policy.effective_from || '').slice(0, 10),
        effective_to: policy.effective_to ? String(policy.effective_to).slice(0, 10) : '',
        is_active: Boolean(Number(policy.is_active)),
        notes: policy.notes || '',
      });
      this.policyRulesText = JSON.stringify(policy.rules || {}, null, 2);
    } else {
      this.editingPolicyId = null;
      this.policyForm.reset({
        policy_code: this.settingsForm.value.country_code === 'AE' ? 'EOSB' : 'PF',
        policy_name: '',
        country_code: this.settingsForm.value.country_code || 'IN',
        state_code: this.settingsForm.value.state_code || '',
        financial_year: '2026-27',
        effective_from: new Date().toISOString().split('T')[0],
        effective_to: '',
        is_active: true,
        notes: '',
      });
      this.policyRulesText = JSON.stringify({ enabled: true, employeeRatePct: 0, employerRatePct: 0 }, null, 2);
    }
    this.showPolicyModal = true;
    this.cdr.markForCheck();
  }

  savePolicy(): void {
    if (this.policyForm.invalid) {
      this.policyForm.markAllAsTouched();
      return;
    }
    let parsedRules: any;
    try {
      parsedRules = JSON.parse(this.policyRulesText);
    } catch {
      this.messageService.add({ severity: 'error', summary: 'Invalid JSON', detail: 'Policy Rules JSON must be valid JSON.' });
      return;
    }

    const payload = { ...this.policyForm.value, rules: parsedRules };
    this.savingPolicy = true;
    this.cdr.markForCheck();

    const obs = this.editingPolicyId
      ? this.payrollService.updateStatutoryPolicy(this.editingPolicyId, payload)
      : this.payrollService.createStatutoryPolicy(payload);

    obs.subscribe({
      next: (res) => {
        this.savingPolicy = false;
        if (res?.success) {
          this.policies = res.data || [];
          this.showPolicyModal = false;
          this.messageService.add({ severity: 'success', summary: 'Policy Saved', detail: 'Statutory policy updated.' });
        }
        this.cdr.markForCheck();
      },
      error: (err) => {
        this.savingPolicy = false;
        this.messageService.add({ severity: 'error', summary: 'Error', detail: err?.error?.message || 'Failed to save policy.' });
        this.cdr.markForCheck();
      },
    });
  }
}
