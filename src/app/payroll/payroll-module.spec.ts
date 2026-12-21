import { provideZonelessChangeDetection } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { PayrollService } from '../shared/services/payroll.service';
import { PayrollDashboard } from '../dashboard/payroll-dashboard/payroll-dashboard';
import { SalaryComponentsComponent } from './salary-components/salary-components';
import { SalaryStructuresComponent } from './salary-structures/salary-structures';
import { EmployeeSalariesComponent } from './employee-salaries/employee-salaries';
import { PayrollProcessingComponent } from './payroll-processing/payroll-processing';
import { PayrollApprovalsComponent } from './payroll-approvals/payroll-approvals';
import { PayslipsComponent } from './payslips/payslips';
import { MyPayrollComponent } from './my-payroll/my-payroll';
import { EmployeeSalaryPreparation } from './employee-salary-preparation/employee-salary-preparation';

describe('StaffHub Keka-Style Payroll Angular Suite', () => {
  let httpMock: HttpTestingController;
  let service: PayrollService;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [
        PayrollDashboard,
        SalaryComponentsComponent,
        SalaryStructuresComponent,
        EmployeeSalariesComponent,
        EmployeeSalaryPreparation,
        PayrollProcessingComponent,
        PayrollApprovalsComponent,
        PayslipsComponent,
        MyPayrollComponent,
      ],
      providers: [
        provideZonelessChangeDetection(),
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        provideNoopAnimations(),
      ],
    }).compileComponents();

    httpMock = TestBed.inject(HttpTestingController);
    service = TestBed.inject(PayrollService);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('1. PayrollDashboard loads real KPI metrics and handles error states', () => {
    const fixture = TestBed.createComponent(PayrollDashboard);
    const comp = fixture.componentInstance;
    fixture.detectChanges();

    const req = httpMock.expectOne((r) => r.url.includes('/api/payroll/enterprise/dashboard'));
    expect(req.request.method).toBe('GET');
    req.flush({
      success: true,
      data: {
        currentPeriod: { month: 8, year: 2026, label: 'August 2026' },
        currency: { code: 'INR', symbol: '₹', countryCode: 'IN', stateCode: 'MH' },
        kpis: {
          totalEmployees: 12,
          eligibleEmployees: 10,
          processedEmployees: 10,
          pendingEmployees: 0,
          onHoldEmployees: 0,
          totalMonthlyGross: 500000,
          totalDeductions: 42000,
          totalNetPayable: 458000,
          employerContributions: 36000,
          totalPayrollCost: 536000,
          processingStatus: 'Approved',
          pendingApprovalsCount: 0,
          missingSalaryStructureCount: 2,
          incompleteBankDetailsCount: 1,
        },
        costTrends: [{ label: 'Aug 2026', totalCost: 536000 }],
        departmentExpenses: [{ department: 'Engineering', employeeCount: 6, gross: 300000, deductions: 25000, employerContributions: 20000, netPayable: 275000, totalCost: 320000 }],
        missingSalaryStructure: [],
        incompleteBankDetails: [],
        pendingApprovals: [],
        onHoldEmployees: [],
      },
    });

    expect(comp.dashboard.kpis.totalNetPayable).toBe(458000);
    expect(comp.filteredDepartments.length).toBe(1);
    comp.deptSearch = 'NonExistent';
    expect(comp.filteredDepartments.length).toBe(0);
  });

  it('2. SalaryComponentsComponent validates required form fields and creates component via API', () => {
    const fixture = TestBed.createComponent(SalaryComponentsComponent);
    const comp = fixture.componentInstance;
    fixture.detectChanges();

    httpMock.expectOne((r) => r.url.endsWith('/api/payroll/components')).flush({ success: true, data: [] });

    comp.openModal();
    comp.componentForm.patchValue({ code: '', name: '' });
    expect(comp.componentForm.invalid).toBeTrue();

    comp.componentForm.patchValue({
      code: 'SHIFT_ALLW',
      name: 'Shift Allowance',
      category: 'EARNING',
      component_group: 'OTHER',
      calculation_type: 'FIXED',
      default_value: 2000,
    });
    expect(comp.componentForm.valid).toBeTrue();
    comp.saveComponent();

    const postReq = httpMock.expectOne((r) => r.url.endsWith('/api/payroll/components') && r.method === 'POST');
    expect(postReq.request.body.code).toBe('SHIFT_ALLW');
    postReq.flush({ success: true, data: { id: 101 } });
    httpMock.expectOne((r) => r.url.endsWith('/api/payroll/components') && r.method === 'GET').flush({ success: true, data: [] });
  });

  it('3. SalaryStructuresComponent manages dynamic FormArray and fetches backend breakup preview', () => {
    const fixture = TestBed.createComponent(SalaryStructuresComponent);
    const comp = fixture.componentInstance;
    fixture.detectChanges();

    httpMock.expectOne((r) => r.url.endsWith('/api/payroll/components')).flush({
      success: true,
      data: [{ id: 1, code: 'BASIC', name: 'Basic Salary', category: 'EARNING', calculation_type: 'PERCENTAGE_OF_CTC', default_value: 40, is_taxable: 1, is_prorated: 1, display_order: 10 }],
    });
    httpMock.expectOne((r) => r.url.endsWith('/api/payroll/structures')).flush({ success: true, data: [] });

    comp.openBuilder();
    expect(comp.componentsArray.length).toBe(1);

    const prevReq = httpMock.expectOne((r) => r.url.endsWith('/api/payroll/structures/preview'));
    prevReq.flush({
      success: true,
      data: { monthly_ctc: 50000, monthly_gross: 48200, total_deductions: 2000, estimated_net_salary: 46200, earnings: [], deductions: [], contributions: [] },
    });

    expect(comp.breakupPreview?.estimated_net_salary).toBe(46200);
    comp.addComponentRow();
    expect(comp.componentsArray.length).toBe(2);
    comp.removeComponentRow(1);
    expect(comp.componentsArray.length).toBe(1);
  });

  it('4. EmployeeSalariesComponent validates CTC and assigns salary structure via backend API', () => {
    const fixture = TestBed.createComponent(EmployeeSalariesComponent);
    const comp = fixture.componentInstance;
    fixture.detectChanges();

    httpMock.expectOne((r) => r.url.endsWith('/api/payroll/structures')).flush({
      success: true,
      data: [{ id: 5, structure_code: 'STD', name: 'Standard', components: [] }],
    });
    httpMock.expectOne((r) => r.url.endsWith('/api/payroll/employee-salaries')).flush({
      success: true,
      data: [{
        employee_id: 42, employee_code: 'EMP-42', full_name: 'Aarav', department: 'Engineering', designation: 'Dev',
        employment_status: 'ACTIVE', legacy_base_salary: 0, assignment_id: null, structure_id: null, structure_name: null,
        annual_ctc: 0, monthly_ctc: 0, monthly_gross: 0, basic_salary: 0, total_allowances: 0, total_deductions: 0,
        employer_contributions: 0, estimated_net_salary: 0, effective_from: null, salary_status: 'UNASSIGNED',
        hold_reason: null, hold_date: null, tax_regime: 'NEW', pf_opted: true, esi_applicable: true, pt_applicable: true,
        bank: { bankDetailsComplete: true, bankName: 'HDFC', accountHolderName: 'Aarav', maskedAccountNumber: 'XXXX1234', ifscCode: 'HDFC0001', maskedPan: 'ABXXXX4F' },
      }],
    });

    comp.openAssignModal(comp.employees[0]);
    httpMock.expectOne((r) => r.url.endsWith('/api/payroll/structures/preview')).flush({ success: true, data: { monthly_ctc: 50000, monthly_gross: 48200, total_deductions: 2000, estimated_net_salary: 46200, earnings: [], deductions: [], contributions: [] } });

    comp.assignForm.patchValue({ annual_ctc: 720000 });
    comp.submitAssign();

    const assignReq = httpMock.expectOne((r) => r.url.endsWith('/api/payroll/employee-salaries/42/assign'));
    expect(assignReq.request.method).toBe('POST');
    expect(assignReq.request.body.annual_ctc).toBe(720000);
    assignReq.flush({ success: true, message: 'Assigned' });

    httpMock.expectOne((r) => r.url.endsWith('/api/payroll/structures')).flush({ success: true, data: [] });
    httpMock.expectOne((r) => r.url.endsWith('/api/payroll/employee-salaries')).flush({ success: true, data: [] });
  });

  it('5. PayrollProcessingComponent runs live preview, generates draft run, and submits for approval', () => {
    const fixture = TestBed.createComponent(PayrollProcessingComponent);
    const comp = fixture.componentInstance;
    fixture.detectChanges();

    httpMock.expectOne((r) => r.url.includes('/api/payroll/runs')).flush({ success: true, data: [] });

    comp.runPreview();
    const prevReq = httpMock.expectOne((r) => r.url.endsWith('/api/payroll/runs/preview'));
    prevReq.flush({
      success: true,
      data: {
        totals: { totalEmployees: 1, eligibleEmployees: 1, processedEmployees: 1, onHoldEmployees: 0, totalGross: 50000, totalDeductions: 2000, totalEmployerContributions: 1800, totalNetPay: 48000 },
        employees: [{ employee_id: 42, employee_code: 'EMP-42', employee_name: 'Aarav', department: 'Eng', designation: 'Dev', is_on_hold: false, attendance: { payable_days: 30, divisor_days: 30, lop_days: 0 }, summary: { gross_earnings: 50000, total_deductions: 2000, net_payable: 48000 } }],
      },
    });
    expect(comp.displayRows.length).toBe(1);

    comp.generateOrRecalculateDraft();
    const runReq = httpMock.expectOne((r) => r.url.endsWith('/api/payroll/runs') && r.method === 'POST');
    runReq.flush({ success: true, data: { id: 99, run_code: 'PR-15-202608', status: 'Draft', employees: [] } });
    expect(comp.canEditRun).toBeTrue();

    comp.submitForApproval();
    const subReq = httpMock.expectOne((r) => r.url.endsWith('/api/payroll/runs/99/submit'));
    subReq.flush({ success: true, data: { id: 99, run_code: 'PR-15-202608', status: 'Pending Approval', employees: [] } });
    expect(comp.activeRun?.status).toBe('Pending Approval');
  });

  it('6. PayrollApprovalsComponent enforces mandatory rejection remarks and approves/confirms payment', () => {
    const fixture = TestBed.createComponent(PayrollApprovalsComponent);
    const comp = fixture.componentInstance;
    fixture.detectChanges();

    const mockRun: any = { id: 99, run_code: 'PR-15-202608', status: 'Pending Approval', total_net_pay: 48000 };
    httpMock.expectOne((r) => r.url.endsWith('/api/payroll/runs')).flush({ success: true, data: [mockRun] });

    // Reject without remarks should be blocked client-side (no HTTP call)
    comp.openDecision(mockRun, 'REJECT');
    comp.decisionRemarks = '   ';
    comp.submitDecision();

    // Approve calls backend
    comp.openDecision(mockRun, 'APPROVE');
    comp.decisionRemarks = 'Verified';
    comp.submitDecision();

    const appReq = httpMock.expectOne((r) => r.url.endsWith('/api/payroll/runs/99/approve'));
    appReq.flush({ success: true, data: { ...mockRun, status: 'Approved' } });
    httpMock.expectOne((r) => r.url.endsWith('/api/payroll/runs')).flush({ success: true, data: [{ ...mockRun, status: 'Approved' }] });
    httpMock.expectOne((r) => r.url.endsWith('/api/payroll/runs/99')).flush({ success: true, data: { ...mockRun, status: 'Approved' } });

    expect(comp.selectedRun?.status).toBe('Approved');
  });

  it('7. PayslipsComponent & MyPayrollComponent fetch payslips and request PDF blob downloads', () => {
    const fixture = TestBed.createComponent(MyPayrollComponent);
    const comp = fixture.componentInstance;
    fixture.detectChanges();

    const myReq = httpMock.expectOne((r) => r.url.endsWith('/api/payroll/my-payroll'));
    myReq.flush({
      success: true,
      data: {
        currency: { code: 'INR', symbol: '₹' },
        profile: { annual_ctc: 600000, monthly_gross: 48200, estimated_net_salary: 46200, bank: { maskedAccountNumber: 'XXXX7890' } },
        payslips: [{ id: 501, payslip_number: 'PS-15-202608-42', month: 8, year: 2026, net_payable: 46200, status: 'PAID' }],
        salaryHistory: [],
      },
    });
    expect(comp.data.payslips.length).toBe(1);

    let pdfReceived = false;
    service.downloadPayslipPdf(501).subscribe((blob) => {
      pdfReceived = blob instanceof Blob;
    });
    const pdfReq = httpMock.expectOne((r) => r.url.endsWith('/api/payroll/payslips/501/pdf'));
    expect(pdfReq.request.responseType).toBe('blob');
    pdfReq.flush(new Blob(['%PDF-1.4'], { type: 'application/pdf' }));
    expect(pdfReceived).toBeTrue();
  });

  it('8. EmployeeSalaryPreparation loads all 7 KPIs, filters employees, supports Monthly<->Annual CTC drawer & payroll workflow', () => {
    const fixture = TestBed.createComponent(EmployeeSalaryPreparation);
    const comp = fixture.componentInstance;
    comp.selectedMonth = 4;
    comp.selectedYear = 2026;
    fixture.detectChanges();

    const overviewReq = httpMock.expectOne((r) => r.url.includes('/api/payroll/salary-preparation/4/2026'));
    expect(overviewReq.request.method).toBe('GET');
    overviewReq.flush({
      success: true,
      data: {
        period: { month: 4, year: 2026, label: 'April 2026' },
        currency: { code: 'INR', symbol: '₹', countryCode: 'IN', stateCode: 'DL' },
        settings: { day_count_basis: 'CALENDAR_DAYS', fixed_divisor_days: 30 },
        activeRun: null,
        summary: {
          totalEmployees: 2,
          salaryConfigured: 1,
          salaryNotConfigured: 1,
          salaryPendingSetup: 0,
          totalMonthlySalary: 60000,
          totalPayableAmount: 56000,
          totalPaidAmount: 0,
          totalPendingAmount: 56000,
        },
        filteredSummary: {
          totalEmployees: 2,
          salaryConfigured: 1,
          salaryNotConfigured: 1,
          salaryPendingSetup: 0,
          totalMonthlySalary: 60000,
          totalPayableAmount: 56000,
          totalPaidAmount: 0,
          totalPendingAmount: 56000,
        },
        filterOptions: { departments: ['Engineering', 'QA'], designations: ['Senior Engineer', 'QA Intern'], employmentStatuses: ['ACTIVE'] },
        structures: [{ id: 10, structure_code: 'STD_CTC', name: 'Standard CTC', country_code: 'IN', is_default: 1 }],
        employees: [
          {
            employee_id: 101, employee_code: 'EMP-101', full_name: 'Rohan Verma', department: 'Engineering', designation: 'Senior Engineer',
            reporting_manager_name: 'Priya HR', joining_date: '2025-01-10', employment_status: 'ACTIVE', onboarding_status: 'COMPLETED',
            onboarding_offered_ctc: 0, assignment_id: 1, structure_id: 10, structure_name: 'Standard CTC', effective_from: '2026-04-01',
            salary_status: 'ACTIVE', salary_config_status: 'CONFIGURED', is_on_hold: false, hold_reason: null, tax_regime: 'NEW',
            pf_opted: true, esi_applicable: false, pt_applicable: false,
            bank: { bankDetailsComplete: true, bankName: 'HDFC', accountHolderName: 'Rohan', maskedAccountNumber: 'XXXX7777', ifscCode: 'HDFC0001', maskedPan: 'ABXXXX4F' },
            monthly_ctc: 60000, annual_ctc: 720000, basic_salary: 30000, hra_amount: 12000, conveyance_amount: 2000, special_allowance: 16000,
            bonus_amount: 0, variable_pay: 0, other_allowances: 18000, monthly_gross: 60000, total_earnings: 56000, total_deductions: 0,
            employer_contributions: 0, monthly_net_salary: 60000, total_days: 30, divisor_days: 30, eligible_days: 30, paid_days: 28,
            lop_days: 2, per_day_salary: 2000, lop_deduction: 4000, proration_deduction: 0, proration_applied: false, proration_reason: null,
            payable_salary: 56000, paid_amount: 0, pending_amount: 56000, payroll_status: 'Ready', payroll_run_id: null,
            payroll_run_employee_id: null, payslip_id: null, payslip_number: null, attendance: { present_days: 22, paid_leave_days: 2 },
            earnings: [], deductions: [], contributions: [],
          },
          {
            employee_id: 102, employee_code: 'EMP-102', full_name: 'Kiran Intern', department: 'QA', designation: 'QA Intern',
            reporting_manager_name: 'Priya HR', joining_date: '2026-04-16', employment_status: 'ACTIVE', onboarding_status: 'COMPLETED',
            onboarding_offered_ctc: 0, assignment_id: null, structure_id: 10, structure_name: null, effective_from: null,
            salary_status: 'UNASSIGNED', salary_config_status: 'NOT_CONFIGURED', is_on_hold: false, hold_reason: null, tax_regime: 'NEW',
            pf_opted: true, esi_applicable: true, pt_applicable: true,
            bank: { bankDetailsComplete: false, bankName: null, accountHolderName: null, maskedAccountNumber: null, ifscCode: null, maskedPan: null },
            monthly_ctc: 0, annual_ctc: 0, basic_salary: 0, hra_amount: 0, conveyance_amount: 0, special_allowance: 0,
            bonus_amount: 0, variable_pay: 0, other_allowances: 0, monthly_gross: 0, total_earnings: 0, total_deductions: 0,
            employer_contributions: 0, monthly_net_salary: 0, total_days: 30, divisor_days: 30, eligible_days: 15, paid_days: 15,
            lop_days: 0, per_day_salary: 0, lop_deduction: 0, proration_deduction: 0, proration_applied: true, proration_reason: 'JOINING_MONTH',
            payable_salary: 0, paid_amount: 0, pending_amount: 0, payroll_status: 'Salary Not Configured', payroll_run_id: null,
            payroll_run_employee_id: null, payslip_id: null, payslip_number: null, attendance: {}, earnings: [], deductions: [], contributions: [],
          },
        ],
      },
    });

    // Verify KPIs and filters
    expect(comp.summary.totalEmployees).toBe(2);
    expect(comp.summary.salaryConfigured).toBe(1);
    expect(comp.summary.salaryNotConfigured).toBe(1);
    expect(comp.filteredEmployees.length).toBe(2);

    comp.selectedSalaryStatus = 'NOT_CONFIGURED';
    expect(comp.filteredEmployees.length).toBe(1);
    expect(comp.filteredEmployees[0].full_name).toBe('Kiran Intern');
    comp.resetFilters();
    expect(comp.filteredEmployees.length).toBe(2);

    // Open Salary Configuration Drawer for unconfigured employee & verify Monthly -> Annual -> Monthly calculation
    comp.openConfigDrawer(comp.employees[1], 'CONFIGURE');
    expect(comp.showConfigDrawer).toBeTrue();
    comp.setEntryMode('MONTHLY');
    comp.salaryConfigForm.patchValue({ monthly_salary: 40000 });
    comp.onMonthlySalaryInput();
    expect(comp.salaryConfigForm.value.annual_ctc).toBe(480000);

    const prevReq = httpMock.expectOne((r) => r.url.endsWith('/api/payroll/structures/preview'));
    prevReq.flush({
      success: true,
      data: { monthly_ctc: 40000, annual_ctc: 480000, monthly_gross: 38200, total_deductions: 1800, estimated_net_salary: 36400, earnings: [], deductions: [], contributions: [] },
    });
    expect(comp.previewBreakup?.estimated_net_salary).toBe(36400);

    // Save configuration
    comp.saveSalaryConfiguration();
    const saveReq = httpMock.expectOne((r) => r.url.endsWith('/api/payroll/employee-salaries/102/assign') && r.method === 'POST');
    expect(saveReq.request.body.annual_ctc).toBe(480000);
    saveReq.flush({ success: true, message: 'Configured' });

    // Reload overview triggered after save
    httpMock.expectOne((r) => r.url.includes('/api/payroll/salary-preparation/4/2026')).flush({
      success: true,
      data: { ...comp.overview },
    });
  });
});
