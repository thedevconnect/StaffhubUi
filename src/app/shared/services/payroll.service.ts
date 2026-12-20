import { Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import {
  ApiResponse,
  EmployeePayslip,
  EmployeeSalaryRow,
  PayrollAdjustment,
  PayrollComponentItem,
  PayrollReportResponse,
  PayrollRun,
  PayrollSettings,
  SalaryBreakupPreview,
  SalaryPreparationEmployeeDetail,
  SalaryPreparationOverview,
  SalaryStructure,
  StatutoryPolicy,
} from '../models/payroll.model';

@Injectable({
  providedIn: 'root',
})
export class PayrollService {
  private readonly apiUrl = `${environment.apiBaseUrl}/api/payroll`;

  constructor(private readonly http: HttpClient) {}

  // =========================================================================
  // ENTERPRISE KEKA-STYLE PAYROLL APIs
  // =========================================================================
  getEnterpriseDashboard(month?: number, year?: number): Observable<ApiResponse<any>> {
    let params = new HttpParams();
    if (month) params = params.set('month', String(month));
    if (year) params = params.set('year', String(year));
    return this.http.get<ApiResponse<any>>(`${this.apiUrl}/enterprise/dashboard`, { params });
  }

  getAuditLogs(entityType?: string, limit = 100): Observable<ApiResponse<any[]>> {
    let params = new HttpParams().set('limit', String(limit));
    if (entityType) params = params.set('entityType', entityType);
    return this.http.get<ApiResponse<any[]>>(`${this.apiUrl}/audit-logs`, { params });
  }

  // Super Admin Company Access
  listCompaniesPayrollAccess(): Observable<ApiResponse<any[]>> {
    return this.http.get<ApiResponse<any[]>>(`${this.apiUrl}/admin/companies`);
  }

  updateCompanyPayrollAccess(
    companyId: number,
    payload: { payroll_enabled?: boolean; payroll_country?: string; payroll_state?: string | null; payroll_currency?: string }
  ): Observable<ApiResponse<any>> {
    return this.http.put<ApiResponse<any>>(`${this.apiUrl}/admin/companies/${companyId}`, payload);
  }

  // Settings & Statutory Policies
  getSettingsAndPolicies(): Observable<ApiResponse<{ settings: PayrollSettings; policies: StatutoryPolicy[]; company: any }>> {
    return this.http.get<ApiResponse<{ settings: PayrollSettings; policies: StatutoryPolicy[]; company: any }>>(`${this.apiUrl}/settings`);
  }

  saveSettings(payload: Partial<PayrollSettings>): Observable<ApiResponse<PayrollSettings>> {
    return this.http.put<ApiResponse<PayrollSettings>>(`${this.apiUrl}/settings`, payload);
  }

  createStatutoryPolicy(payload: any): Observable<ApiResponse<StatutoryPolicy[]>> {
    return this.http.post<ApiResponse<StatutoryPolicy[]>>(`${this.apiUrl}/statutory-policies`, payload);
  }

  updateStatutoryPolicy(id: number, payload: any): Observable<ApiResponse<StatutoryPolicy[]>> {
    return this.http.put<ApiResponse<StatutoryPolicy[]>>(`${this.apiUrl}/statutory-policies/${id}`, payload);
  }

  // Salary Components
  listComponents(): Observable<ApiResponse<PayrollComponentItem[]>> {
    return this.http.get<ApiResponse<PayrollComponentItem[]>>(`${this.apiUrl}/components`);
  }

  createComponent(payload: Partial<PayrollComponentItem>): Observable<ApiResponse<PayrollComponentItem>> {
    return this.http.post<ApiResponse<PayrollComponentItem>>(`${this.apiUrl}/components`, payload);
  }

  updateComponent(id: number, payload: Partial<PayrollComponentItem>): Observable<ApiResponse<any>> {
    return this.http.put<ApiResponse<any>>(`${this.apiUrl}/components/${id}`, payload);
  }

  deleteComponent(id: number): Observable<ApiResponse<any>> {
    return this.http.delete<ApiResponse<any>>(`${this.apiUrl}/components/${id}`);
  }

  // Salary Structures
  listStructures(): Observable<ApiResponse<SalaryStructure[]>> {
    return this.http.get<ApiResponse<SalaryStructure[]>>(`${this.apiUrl}/structures`);
  }

  createStructure(payload: any): Observable<ApiResponse<SalaryStructure>> {
    return this.http.post<ApiResponse<SalaryStructure>>(`${this.apiUrl}/structures`, payload);
  }

  updateStructure(id: number, payload: any): Observable<ApiResponse<SalaryStructure>> {
    return this.http.put<ApiResponse<SalaryStructure>>(`${this.apiUrl}/structures/${id}`, payload);
  }

  previewSalaryBreakup(payload: any): Observable<ApiResponse<SalaryBreakupPreview>> {
    return this.http.post<ApiResponse<SalaryBreakupPreview>>(`${this.apiUrl}/structures/preview`, payload);
  }

  // Employee Salaries
  listEmployeeSalaries(): Observable<ApiResponse<EmployeeSalaryRow[]>> {
    return this.http.get<ApiResponse<EmployeeSalaryRow[]>>(`${this.apiUrl}/employee-salaries`);
  }

  getEmployeeSalaryProfile(employeeId: number): Observable<ApiResponse<{ profile: EmployeeSalaryRow; history: any[] }>> {
    return this.http.get<ApiResponse<{ profile: EmployeeSalaryRow; history: any[] }>>(`${this.apiUrl}/employee-salaries/${employeeId}`);
  }

  assignEmployeeSalary(employeeId: number, payload: any): Observable<ApiResponse<any>> {
    return this.http.post<ApiResponse<any>>(`${this.apiUrl}/employee-salaries/${employeeId}/assign`, payload);
  }

  updateEmployeeSalary(employeeId: number, payload: any): Observable<ApiResponse<any>> {
    return this.http.put<ApiResponse<any>>(`${this.apiUrl}/employee-salaries/${employeeId}`, payload);
  }

  getEmployeeSalaryHistory(employeeId: number): Observable<ApiResponse<any[]>> {
    return this.http.get<ApiResponse<any[]>>(`${this.apiUrl}/employee-salaries/${employeeId}/history`);
  }

  holdOrReleaseEmployeeSalary(employeeId: number, action: 'HOLD' | 'RELEASE', reason?: string): Observable<ApiResponse<any>> {
    return this.http.post<ApiResponse<any>>(`${this.apiUrl}/employee-salaries/${employeeId}/hold-release`, { action, reason });
  }

  // Unified Enterprise Employee Salary Preparation
  getSalaryPreparation(
    month: number,
    year: number,
    filters?: {
      search?: string;
      department?: string;
      designation?: string;
      employmentStatus?: string;
      salaryStatus?: string;
      includeInactive?: boolean;
    }
  ): Observable<ApiResponse<SalaryPreparationOverview>> {
    let params = new HttpParams();
    if (filters?.search) params = params.set('search', filters.search);
    if (filters?.department && filters.department !== 'ALL') params = params.set('department', filters.department);
    if (filters?.designation && filters.designation !== 'ALL') params = params.set('designation', filters.designation);
    if (filters?.employmentStatus && filters.employmentStatus !== 'ALL') params = params.set('employmentStatus', filters.employmentStatus);
    if (filters?.salaryStatus && filters.salaryStatus !== 'ALL') params = params.set('salaryStatus', filters.salaryStatus);
    if (filters?.includeInactive) params = params.set('includeInactive', 'true');
    return this.http.get<ApiResponse<SalaryPreparationOverview>>(`${this.apiUrl}/salary-preparation/${month}/${year}`, { params });
  }

  getSalaryPreparationEmployeeDetail(
    employeeId: number,
    month: number,
    year: number
  ): Observable<ApiResponse<SalaryPreparationEmployeeDetail>> {
    return this.http.get<ApiResponse<SalaryPreparationEmployeeDetail>>(
      `${this.apiUrl}/salary-preparation/employee/${employeeId}/${month}/${year}`
    );
  }

  // Adjustments & Arrears
  listAdjustments(filters?: { month?: number; year?: number; employeeId?: number; status?: string }): Observable<ApiResponse<PayrollAdjustment[]>> {
    let params = new HttpParams();
    if (filters?.month) params = params.set('month', String(filters.month));
    if (filters?.year) params = params.set('year', String(filters.year));
    if (filters?.employeeId) params = params.set('employeeId', String(filters.employeeId));
    if (filters?.status) params = params.set('status', filters.status);
    return this.http.get<ApiResponse<PayrollAdjustment[]>>(`${this.apiUrl}/adjustments`, { params });
  }

  createAdjustment(payload: any): Observable<ApiResponse<PayrollAdjustment>> {
    return this.http.post<ApiResponse<PayrollAdjustment>>(`${this.apiUrl}/adjustments`, payload);
  }

  cancelAdjustment(id: number): Observable<ApiResponse<any>> {
    return this.http.delete<ApiResponse<any>>(`${this.apiUrl}/adjustments/${id}`);
  }

  syncExpensesToAdjustments(month: number, year: number): Observable<ApiResponse<{ imported: number }>> {
    return this.http.post<ApiResponse<{ imported: number }>>(`${this.apiUrl}/adjustments/sync-expenses`, { month, year });
  }

  // Payroll Runs Workflow
  previewPayrollRun(month: number, year: number, overrides?: Record<string, any>): Observable<ApiResponse<any>> {
    return this.http.post<ApiResponse<any>>(`${this.apiUrl}/runs/preview`, { month, year, overrides: overrides || {} });
  }

  listPayrollRuns(filters?: { year?: number; status?: string }): Observable<ApiResponse<PayrollRun[]>> {
    let params = new HttpParams();
    if (filters?.year) params = params.set('year', String(filters.year));
    if (filters?.status) params = params.set('status', filters.status);
    return this.http.get<ApiResponse<PayrollRun[]>>(`${this.apiUrl}/runs`, { params });
  }

  getPayrollRunById(runId: number): Observable<ApiResponse<PayrollRun>> {
    return this.http.get<ApiResponse<PayrollRun>>(`${this.apiUrl}/runs/${runId}`);
  }

  createOrRecalculateRun(payload: { month: number; year: number; overrides?: Record<string, any>; notes?: string; runId?: number }): Observable<ApiResponse<PayrollRun>> {
    return this.http.post<ApiResponse<PayrollRun>>(`${this.apiUrl}/runs`, payload);
  }

  updateRunEmployeeInputs(runId: number, employeeId: number, payload: any): Observable<ApiResponse<PayrollRun>> {
    return this.http.put<ApiResponse<PayrollRun>>(`${this.apiUrl}/runs/${runId}/employees/${employeeId}`, payload);
  }

  submitPayrollRun(runId: number, remarks?: string): Observable<ApiResponse<PayrollRun>> {
    return this.http.post<ApiResponse<PayrollRun>>(`${this.apiUrl}/runs/${runId}/submit`, { remarks });
  }

  approvePayrollRun(runId: number, remarks?: string): Observable<ApiResponse<PayrollRun>> {
    return this.http.post<ApiResponse<PayrollRun>>(`${this.apiUrl}/runs/${runId}/approve`, { remarks });
  }

  rejectPayrollRun(runId: number, remarks: string): Observable<ApiResponse<PayrollRun>> {
    return this.http.post<ApiResponse<PayrollRun>>(`${this.apiUrl}/runs/${runId}/reject`, { remarks });
  }

  generatePayslipsForRun(runId: number): Observable<ApiResponse<any>> {
    return this.http.post<ApiResponse<any>>(`${this.apiUrl}/runs/${runId}/generate-payslips`, {});
  }

  confirmPayrollPayment(runId: number, payload: { payment_date?: string; payment_mode?: string; payment_reference?: string; notes?: string }): Observable<ApiResponse<PayrollRun>> {
    return this.http.post<ApiResponse<PayrollRun>>(`${this.apiUrl}/runs/${runId}/confirm-payment`, payload);
  }

  cancelPayrollRun(runId: number, reason?: string): Observable<ApiResponse<any>> {
    return this.http.post<ApiResponse<any>>(`${this.apiUrl}/runs/${runId}/cancel`, { reason });
  }

  // Payslips & Self-Service
  getMyPayroll(): Observable<ApiResponse<any>> {
    return this.http.get<ApiResponse<any>>(`${this.apiUrl}/my-payroll`);
  }

  listPayslips(filters?: { month?: number; year?: number; employeeId?: number; runId?: number }): Observable<ApiResponse<EmployeePayslip[]>> {
    let params = new HttpParams();
    if (filters?.month) params = params.set('month', String(filters.month));
    if (filters?.year) params = params.set('year', String(filters.year));
    if (filters?.employeeId) params = params.set('employeeId', String(filters.employeeId));
    if (filters?.runId) params = params.set('runId', String(filters.runId));
    return this.http.get<ApiResponse<EmployeePayslip[]>>(`${this.apiUrl}/payslips`, { params });
  }

  getPayslipDetail(payslipId: number): Observable<ApiResponse<EmployeePayslip>> {
    return this.http.get<ApiResponse<EmployeePayslip>>(`${this.apiUrl}/payslips/${payslipId}`);
  }

  downloadPayslipPdf(payslipId: number): Observable<Blob> {
    return this.http.get(`${this.apiUrl}/payslips/${payslipId}/pdf`, { responseType: 'blob' });
  }

  downloadBulkPayslipsPdf(filters: { runId?: number; month?: number; year?: number }): Observable<Blob> {
    let params = new HttpParams();
    if (filters.runId) params = params.set('runId', String(filters.runId));
    if (filters.month) params = params.set('month', String(filters.month));
    if (filters.year) params = params.set('year', String(filters.year));
    return this.http.get(`${this.apiUrl}/payslips/bulk/pdf`, { params, responseType: 'blob' });
  }

  // Reports
  getPayrollReport(reportType: string, filters?: { month?: number; year?: number; department?: string }): Observable<ApiResponse<PayrollReportResponse>> {
    let params = new HttpParams();
    if (filters?.month) params = params.set('month', String(filters.month));
    if (filters?.year) params = params.set('year', String(filters.year));
    if (filters?.department) params = params.set('department', filters.department);
    return this.http.get<ApiResponse<PayrollReportResponse>>(`${this.apiUrl}/reports/${reportType}`, { params });
  }

  downloadPayrollReportCsv(reportType: string, filters?: { month?: number; year?: number; department?: string }): Observable<Blob> {
    let params = new HttpParams().set('format', 'csv');
    if (filters?.month) params = params.set('month', String(filters.month));
    if (filters?.year) params = params.set('year', String(filters.year));
    if (filters?.department) params = params.set('department', filters.department);
    return this.http.get(`${this.apiUrl}/reports/${reportType}`, { params, responseType: 'blob' });
  }

  // =========================================================================
  // LEGACY METHODS (PRESERVED FOR 100% BACKWARD COMPATIBILITY)
  // =========================================================================
  getEmployeesPayroll(month: number, year: number): Observable<any> {
    return this.http.get<any>(`${this.apiUrl}/employees/${month}/${year}`);
  }

  getEmployeePayrollDetails(employeeId: number, month: number, year: number): Observable<any> {
    return this.http.get<any>(`${this.apiUrl}/employee/${employeeId}/${month}/${year}`);
  }

  savePayroll(employeeId: number, month: number, year: number, base_salary: number, payable_days: number | null = null): Observable<any> {
    return this.http.post<any>(`${this.apiUrl}/save`, { employee_id: employeeId, month, year, base_salary, payable_days });
  }

  processPayroll(month: number, year: number): Observable<any> {
    return this.http.post<any>(`${this.apiUrl}/process`, { month, year });
  }

  setBaseSalary(employee_id: number, base_salary: number, effective_from: string | null = null): Observable<any> {
    return this.http.post<any>(`${this.apiUrl}/set-base-salary`, { employee_id, base_salary, effective_from });
  }

  recordPayment(data: { payroll_id?: number; employee_id: number; amount: number; payment_mode?: string; reference_number?: string; payment_date?: string; notes?: string; month?: number; year?: number }): Observable<any> {
    return this.http.post<any>(`${this.apiUrl}/record-payment`, data);
  }

  getEmployeePayrollLedger(employeeId: number): Observable<any> {
    return this.http.get<any>(`${this.apiUrl}/ledger/${employeeId}`);
  }

  getMonthlyComponents(): Observable<any> {
    return this.http.get<any>(`${this.apiUrl}/monthly-components`);
  }

  createMonthlyComponent(data: any): Observable<any> {
    return this.http.post<any>(`${this.apiUrl}/monthly-components`, data);
  }

  updateMonthlyComponent(id: number, data: any): Observable<any> {
    return this.http.put<any>(`${this.apiUrl}/monthly-components/${id}`, data);
  }

  deleteMonthlyComponent(id: number): Observable<any> {
    return this.http.delete<any>(`${this.apiUrl}/monthly-components/${id}`);
  }

  getYearlyComponents(): Observable<any> {
    return this.http.get<any>(`${this.apiUrl}/yearly-components`);
  }

  createYearlyComponent(data: any): Observable<any> {
    return this.http.post<any>(`${this.apiUrl}/yearly-components`, data);
  }

  updateYearlyComponent(id: number, data: any): Observable<any> {
    return this.http.put<any>(`${this.apiUrl}/yearly-components/${id}`, data);
  }

  deleteYearlyComponent(id: number): Observable<any> {
    return this.http.delete<any>(`${this.apiUrl}/yearly-components/${id}`);
  }

  getDashboardSummary(): Observable<any> {
    return this.http.get<any>(`${this.apiUrl}/dashboard-summary`);
  }
}
