export interface ApiResponse<T> {
  success: boolean;
  data: T;
  message?: string;
}

export interface PayrollSettings {
  id?: number;
  company_id?: number;
  country_code: string;
  state_code: string | null;
  currency_code: string;
  currency_symbol: string;
  payroll_frequency: 'MONTHLY';
  cycle_start_day: number;
  cycle_end_day: number;
  payment_day: number;
  day_count_basis: 'CALENDAR_DAYS' | 'FIXED_30' | 'FIXED_DAYS' | 'WORKING_DAYS';
  fixed_divisor_days: number;
  working_days_per_week: number;
  weekly_off_days: string[];
  integrate_attendance: number | boolean;
  integrate_leaves: number | boolean;
  integrate_holidays: number | boolean;
  include_weekly_offs_paid: number | boolean;
  lop_calculation_basis: 'GROSS' | 'BASIC' | 'CTC';
  half_day_deduction_factor: number;
  late_coming_enabled: number | boolean;
  late_marks_per_day_deduction: number;
  late_deduction_factor: number;
  overtime_enabled: number | boolean;
  overtime_rate_multiplier: number;
  standard_daily_hours: number;
  arrear_calculation_enabled: number | boolean;
  rounding_mode: 'NEAREST_RUPEE' | 'NEAREST_TWO_DECIMALS' | 'FLOOR' | 'CEIL';
  require_approval: number | boolean;
  allow_self_approval: number | boolean;
  auto_generate_payslip_on_approval: number | boolean;
  financial_year_start_month: number;
}

export interface StatutoryPolicy {
  id: number;
  company_id: number;
  policy_code: string;
  policy_name: string;
  country_code: string;
  state_code: string | null;
  financial_year: string;
  effective_from: string;
  effective_to: string | null;
  version_number: number;
  rules: Record<string, any>;
  is_active: number | boolean;
  notes?: string | null;
}

export interface PayrollComponentItem {
  id: number;
  company_id: number;
  code: string;
  name: string;
  category: 'EARNING' | 'DEDUCTION' | 'EMPLOYER_CONTRIBUTION' | 'REIMBURSEMENT';
  component_group: string;
  calculation_type: 'FIXED' | 'PERCENTAGE_OF_BASIC' | 'PERCENTAGE_OF_GROSS' | 'PERCENTAGE_OF_CTC' | 'FORMULA' | 'STATUTORY_POLICY';
  default_value: number;
  formula_expression: string | null;
  statutory_policy_code: string | null;
  is_taxable: number | boolean;
  is_prorated: number | boolean;
  is_part_of_ctc: number | boolean;
  is_part_of_gross: number | boolean;
  is_statutory: number | boolean;
  is_balancing_component: number | boolean;
  show_on_payslip: number | boolean;
  display_order: number;
  is_active: number | boolean;
  description?: string | null;
}

export interface StructureComponentLink {
  id?: number;
  component_id: number;
  code?: string;
  name?: string;
  category?: string;
  component_group?: string;
  statutory_policy_code?: string | null;
  calculation_type: string;
  value: number;
  formula_expression?: string | null;
  is_taxable: number | boolean;
  is_prorated: number | boolean;
  display_order: number;
}

export interface SalaryStructure {
  id: number;
  company_id: number;
  structure_code: string;
  name: string;
  description: string | null;
  country_code: string;
  state_code: string | null;
  effective_from: string;
  is_default: number | boolean;
  is_active: number | boolean;
  assigned_employees?: number;
  components: StructureComponentLink[];
}

export interface SalaryBreakupPreview {
  annual_ctc: number;
  monthly_ctc: number;
  basic_salary: number;
  total_allowances: number;
  monthly_gross: number;
  annual_gross: number;
  total_deductions: number;
  annual_deductions: number;
  employer_contributions: number;
  annual_employer_contributions: number;
  monthly_taxable_income: number;
  annual_taxable_income: number;
  estimated_net_salary: number;
  annual_net_salary: number;
  earnings: Array<{ code: string; name: string; monthly_amount: number; annual_amount: number; is_taxable: boolean; is_prorated: boolean }>;
  deductions: Array<{ code: string; name: string; monthly_amount: number; annual_amount: number; is_statutory: boolean; policy_version?: string | null }>;
  contributions: Array<{ code: string; name: string; monthly_amount: number; annual_amount: number; policy_version?: string | null }>;
}

export interface EmployeeSalaryRow {
  employee_id: number;
  employee_code: string;
  full_name: string;
  email?: string;
  department: string;
  designation: string;
  joining_date?: string;
  employment_status: string;
  legacy_base_salary: number;
  assignment_id: number | null;
  structure_id: number | null;
  structure_name: string | null;
  annual_ctc: number;
  monthly_ctc: number;
  monthly_gross: number;
  basic_salary: number;
  total_allowances: number;
  total_deductions: number;
  employer_contributions: number;
  estimated_net_salary: number;
  effective_from: string | null;
  salary_status: 'ACTIVE' | 'ON_HOLD' | 'SUPERSEDED' | 'UNASSIGNED';
  hold_reason: string | null;
  hold_date: string | null;
  tax_regime: 'NEW' | 'OLD' | 'NONE';
  pf_opted: boolean;
  esi_applicable: boolean;
  pt_applicable: boolean;
  bank: {
    bankDetailsComplete: boolean;
    bankName: string | null;
    accountHolderName: string | null;
    maskedAccountNumber: string | null;
    ifscCode: string | null;
    maskedPan: string | null;
  };
  breakup?: SalaryBreakupPreview | null;
}

export interface PayrollRunEmployee {
  id: number;
  payroll_run_id: number;
  employee_id: number;
  employee_code: string;
  employee_name: string;
  department: string;
  designation: string;
  calendar_days: number;
  working_days: number;
  present_days: number;
  absent_days: number;
  paid_leave_days: number;
  unpaid_leave_days: number;
  holiday_days: number;
  weekly_off_days: number;
  half_days: number;
  late_marks: number;
  lop_days: number;
  payable_days: number;
  overtime_hours: number;
  divisor_days: number;
  monthly_ctc: number;
  annual_ctc: number;
  basic_salary: number;
  gross_earnings: number;
  total_allowances: number;
  lop_deduction: number;
  overtime_pay: number;
  arrears_amount: number;
  bonus_incentives: number;
  reimbursements_amount: number;
  total_deductions: number;
  pf_employee: number;
  esi_employee: number;
  pt_employee: number;
  tds_employee: number;
  lwf_employee: number;
  loan_recovery: number;
  advance_recovery: number;
  employer_pf: number;
  employer_esi: number;
  gratuity_provision: number;
  total_employer_contributions: number;
  taxable_income: number;
  net_payable: number;
  previous_net_payable: number | null;
  status: string;
  is_on_hold: number | boolean;
  hold_reason: string | null;
  bank_details_complete: number | boolean;
  bank_snapshot?: any;
  remarks?: string | null;
  earnings?: any[];
  deductions?: any[];
  contributions?: any[];
}

export interface PayrollRun {
  id: number;
  company_id: number;
  period_id: number;
  month: number;
  year: number;
  period_label?: string;
  run_code: string;
  run_type: string;
  status: 'Draft' | 'Processing' | 'Pending Approval' | 'Approved' | 'Rejected' | 'Paid' | 'On Hold' | 'Cancelled';
  total_employees: number;
  eligible_employees: number;
  processed_employees: number;
  on_hold_employees: number;
  total_gross: number;
  total_deductions: number;
  total_employer_contributions: number;
  total_net_pay: number;
  total_ctc: number;
  submitted_by_name?: string;
  approved_by_name?: string;
  paid_by_name?: string;
  submitted_at?: string;
  approved_at?: string;
  rejected_at?: string;
  rejection_reason?: string;
  paid_at?: string;
  payment_date?: string;
  payment_mode?: string;
  payment_reference?: string;
  notes?: string;
  employees?: PayrollRunEmployee[];
  approvals?: any[];
}

export interface PayrollAdjustment {
  id: number;
  employee_id: number;
  employee_name?: string;
  employee_code?: string;
  department?: string;
  month: number;
  year: number;
  adjustment_type: string;
  category: 'EARNING' | 'DEDUCTION';
  title: string;
  amount: number;
  is_taxable: number | boolean;
  reason: string;
  status: 'PENDING' | 'APPLIED' | 'CANCELLED';
  created_at?: string;
}

export interface EmployeePayslip {
  id: number;
  payroll_run_id: number;
  employee_id: number;
  employee_code?: string;
  employee_name?: string;
  department?: string;
  designation?: string;
  month: number;
  year: number;
  payslip_number: string;
  gross_earnings: number;
  total_deductions: number;
  employer_contributions: number;
  net_payable: number;
  net_in_words: string;
  payable_days?: number;
  lop_days?: number;
  payment_date?: string | null;
  payment_reference?: string | null;
  run_code?: string;
  status: string;
  generated_at?: string;
  snapshot?: any;
}

export interface PayrollReportResponse {
  reportType: string;
  title: string;
  currency: { code: string; symbol: string };
  columns: Array<{ key: string; label: string }>;
  rows: Record<string, any>[];
  rowCount: number;
}

export interface SalaryPreparationSummary {
  totalEmployees: number;
  salaryConfigured: number;
  salaryNotConfigured: number;
  salaryPendingSetup: number;
  totalMonthlySalary: number;
  totalPayableAmount: number;
  totalPaidAmount: number;
  totalPendingAmount: number;
}

export interface SalaryPreparationEmployeeRow {
  employee_id: number;
  employee_table_id?: number | null;
  employee_code: string;
  full_name: string;
  email?: string;
  department: string;
  designation: string;
  reporting_manager_id?: number | null;
  reporting_manager_name?: string | null;
  joining_date?: string | null;
  exit_date?: string | null;
  employment_status: string;
  onboarding_status: string;
  onboarding_verification_status?: string | null;
  onboarding_offered_ctc: number;
  source_type?: string;
  assignment_id: number | null;
  structure_id: number | null;
  structure_name: string | null;
  effective_from: string | null;
  salary_status: 'ACTIVE' | 'ON_HOLD' | 'SUPERSEDED' | 'PENDING' | 'UNASSIGNED';
  salary_config_status: 'CONFIGURED' | 'PENDING_SETUP' | 'NOT_CONFIGURED' | 'ON_HOLD';
  is_on_hold: boolean;
  hold_reason: string | null;
  tax_regime: 'NEW' | 'OLD' | 'NONE';
  pf_opted: boolean;
  esi_applicable: boolean;
  pt_applicable: boolean;
  bank: {
    bankDetailsComplete: boolean;
    bankName: string | null;
    accountHolderName: string | null;
    maskedAccountNumber: string | null;
    ifscCode: string | null;
    maskedPan: string | null;
  };
  monthly_ctc: number;
  annual_ctc: number;
  basic_salary: number;
  hra_amount: number;
  conveyance_amount: number;
  special_allowance: number;
  bonus_amount: number;
  variable_pay: number;
  other_allowances: number;
  monthly_gross: number;
  total_earnings: number;
  total_deductions: number;
  employer_contributions: number;
  monthly_net_salary: number;
  total_days: number;
  divisor_days: number;
  eligible_days: number;
  paid_days: number;
  lop_days: number;
  per_day_salary: number;
  lop_deduction: number;
  proration_deduction: number;
  proration_applied: boolean;
  proration_reason: string | null;
  payable_salary: number;
  paid_amount: number;
  pending_amount: number;
  payroll_status: string;
  payroll_run_id: number | null;
  payroll_run_employee_id: number | null;
  payslip_id: number | null;
  payslip_number: string | null;
  attendance: Record<string, any>;
  earnings: any[];
  deductions: any[];
  contributions: any[];
}

export interface SalaryPreparationOverview {
  period: { month: number; year: number; label: string };
  currency: { code: string; symbol: string; countryCode: string; stateCode: string | null };
  settings: PayrollSettings;
  activeRun: {
    id: number;
    run_code: string;
    status: string;
    is_locked: boolean;
    total_gross: number;
    total_deductions: number;
    total_employer_contributions: number;
    total_net_pay: number;
    submitted_at?: string;
    approved_at?: string;
    rejected_at?: string;
    rejection_reason?: string;
    paid_at?: string;
    payment_date?: string;
    payment_mode?: string;
    payment_reference?: string;
    approvals?: any[];
  } | null;
  summary: SalaryPreparationSummary;
  filteredSummary: SalaryPreparationSummary;
  filterOptions: {
    departments: string[];
    designations: string[];
    employmentStatuses: string[];
  };
  structures: Array<{ id: number; structure_code: string; name: string; country_code: string; is_default: number | boolean }>;
  employees: SalaryPreparationEmployeeRow[];
}

export interface SalaryPreparationEmployeeDetail {
  period: { month: number; year: number; label: string };
  currency: { code: string; symbol: string; countryCode: string; stateCode: string | null };
  activeRun: any;
  employee: SalaryPreparationEmployeeRow;
  profile: EmployeeSalaryRow;
  salaryHistory: any[];
  adjustments: PayrollAdjustment[];
  payslips: EmployeePayslip[];
  attendanceDetails: any[];
  attendanceSummary: Record<string, any>;
}
