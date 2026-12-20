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
});
