import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, map } from 'rxjs';
import { environment } from '../../../environments/environment';
import {
  ApiResponse,
  CreateEmployeeRequest,
  Employee,
  UpdateEmployeeRequest
} from './models/employee.model';

@Injectable({
  providedIn: 'root'
})
export class EmployeeManagementService {
  private readonly apiBase = environment.apiBaseUrl;

  constructor(private readonly http: HttpClient) { }

  getEmployees(): Observable<Employee[]> {
    return this.http
      .get<ApiResponse<Employee[]> | Employee[]>(`${this.apiBase}/api/employees`)
      .pipe(map((res) => this.normalizeEmployeeList(res)));
  }

  getGlobalEmployees(): Observable<Employee[]> {
    return this.http
      .get<ApiResponse<Employee[]> | Employee[]>(`${this.apiBase}/api/employees/global`)
      .pipe(map((res) => this.normalizeEmployeeList(res)));
  }

  getEmployeeById(id: number | string): Observable<Employee> {
    return this.http
      .get<ApiResponse<Employee> | Employee>(`${this.apiBase}/api/employees/${id}`)
      .pipe(map((res) => this.normalizeEmployee(this.unwrapData<Employee>(res))));
  }

  createEmployee(payload: CreateEmployeeRequest): Observable<Employee> {
    const apiPayload = this.toApiPayload(payload);
    return this.http
      .post<ApiResponse<Employee> | Employee>(`${this.apiBase}/api/employees`, apiPayload)
      .pipe(map((res) => this.normalizeEmployee(this.unwrapData<Employee>(res))));
  }

  updateEmployee(id: number | string, payload: UpdateEmployeeRequest): Observable<Employee> {
    const apiPayload = this.toApiPayload(payload);
    return this.http
      .put<ApiResponse<Employee> | Employee>(`${this.apiBase}/api/employees/${id}`, apiPayload)
      .pipe(map((res) => this.normalizeEmployee(this.unwrapData<Employee>(res))));
  }

  deleteEmployee(id: number | string): Observable<void> {
    return this.http.delete<void>(`${this.apiBase}/api/employees/${id}`);
  }

  updateCustomLocation(id: number | string, payload: { customLocationAllowed: boolean; customLatitude?: string; customLongitude?: string; customRadius?: number }): Observable<any> {
    return this.http.put(`${this.apiBase}/api/employees/${id}/custom-location`, payload);
  }

  updateReportingManager(id: number | string, payload: { reportingManagerId: number | null; reportingManagerName?: string | null }): Observable<any> {
    return this.http.put(`${this.apiBase}/api/employees/${id}/reporting-manager`, payload);
  }

  getMyTeam(): Observable<{ success: boolean; isReportingManager: boolean; directReporteesCount: number; data: Employee[] }> {
    return this.http
      .get<any>(`${this.apiBase}/api/employees/my-team`)
      .pipe(
        map((res) => ({
          success: !!res?.success,
          isReportingManager: !!res?.isReportingManager,
          directReporteesCount: Number(res?.directReporteesCount || 0),
          data: Array.isArray(res?.data) ? res.data.map((item: any) => this.normalizeEmployee(item)) : []
        }))
      );
  }

  private toApiPayload(payload: CreateEmployeeRequest | UpdateEmployeeRequest): any {
    const companyId = this.toNumberOrUndefined(payload.companyId ?? payload.company_id);
    const reportingManagerId = this.toNumberOrNull(payload.reportingManagerId ?? payload.reporting_manager_id);
    const fullName = String(payload.fullName ?? payload.full_name ?? '').trim();
    const officialEmail = String(payload.officialEmail ?? payload.official_email ?? payload.email ?? '').trim();
    const mobileNumber = String(payload.mobileNumber ?? payload.mobile_number ?? payload.mobile ?? '').trim();
    const designation = String(payload.designation ?? '').trim();
    const department = String(payload.department ?? '').trim();
    const reportingManagerName = String(
      payload.reportingManagerName ?? payload.reporting_manager_name ?? payload.reportingManager ?? ''
    )
      .replace(/\s+/g, ' ')
      .trim();
    const workLocation = this.toWorkLocation(payload.workLocation || payload.work_location || 'OFFICE');
    const employmentType = this.toEmploymentType(payload.employmentType || payload.employment_type || 'FULL_TIME');
    const joiningDate = String(payload.joiningDate ?? payload.joining_date ?? '').trim();
    const email = officialEmail;
    const mobile = mobileNumber;
    const username = payload.username || (officialEmail.includes('@') ? officialEmail.split('@')[0] : officialEmail) || '';
    const role = payload.role || '';
    const status = payload.status || '';

    return {
      fullName,
      officialEmail,
      email,
      mobileNumber,
      mobile,
      username,
      designation,
      department,
      reportingManagerName,
      reportingManagerId,
      joiningDate,
      employmentType,
      workLocation,
      ...((payload.dob || payload.dateOfBirth) ? { dob: payload.dob || payload.dateOfBirth } : {}),
      ...(payload.gender ? { gender: String(payload.gender).toUpperCase() } : {}),
      ...(role ? { role } : {}),
      ...(status ? { status } : {}),
      ...(companyId ? { companyId } : {})
    };
  }

  private toEmploymentType(value: string): string {
    return String(value || 'FULL_TIME')
      .trim()
      .toUpperCase()
      .replace(/[\s-]+/g, '_');
  }

  private toWorkLocation(value: string): 'OFFICE' | 'REMOTE' | 'HYBRID' {
    const normalized = String(value || '')
      .trim()
      .toUpperCase();

    if (normalized === 'REMOTE' || normalized === 'HYBRID') {
      return normalized;
    }

    return 'OFFICE';
  }

  private toNumberOrUndefined(value: unknown): number | undefined {
    const numeric = Number(value);
    return Number.isFinite(numeric) && numeric > 0 ? numeric : undefined;
  }

  private toNumberOrNull(value: unknown): number | null {
    const numeric = Number(value);
    return Number.isFinite(numeric) && numeric > 0 ? numeric : null;
  }

  private normalizeEmployeeList(response: ApiResponse<Employee[]> | Employee[]): Employee[] {
    const value = this.unwrapData<Employee[]>(response);
    if (!Array.isArray(value)) {
      return [];
    }

    return value.map((item) => this.normalizeEmployee(item));
  }

  private unwrapData<T>(response: ApiResponse<T> | T): T {
    if (
      response !== null &&
      typeof response === 'object' &&
      'data' in (response as ApiResponse<T>)
    ) {
      return (response as ApiResponse<T>).data as T;
    }

    return response as T;
  }

  private normalizeEmployee(employee: any): Employee {
    return {
      id: employee?.id ?? employee?.employeeId ?? employee?.employee_id ?? '',
      employeeCode: employee?.employeeCode ?? employee?.employee_code ?? employee?.code ?? employee?.emp_id ?? '',
      emp_id: employee?.emp_id ?? employee?.employeeCode ?? employee?.employee_code ?? employee?.code ?? '',
      fullName: employee?.fullName ?? employee?.full_name ?? employee?.name ?? '',
      full_name: employee?.full_name ?? employee?.fullName ?? employee?.name ?? '',
      officialEmail: employee?.officialEmail ?? employee?.email ?? employee?.official_email ?? '',
      email: employee?.email ?? employee?.officialEmail ?? employee?.official_email ?? '',
      mobileNumber: employee?.mobileNumber ?? employee?.mobile ?? employee?.mobile_number ?? '',
      mobile: employee?.mobile ?? employee?.mobileNumber ?? employee?.mobile_number ?? '',
      designation: employee?.designation ?? '',
      department: employee?.department ?? '',
      reportingManager: employee?.reportingManager ?? employee?.reporting_manager_name ?? employee?.reporting_manager ?? '',
      reportingManagerName: employee?.reportingManagerName ?? employee?.reporting_manager_name ?? employee?.reportingManager ?? employee?.reporting_manager ?? '',
      reporting_manager_name: employee?.reporting_manager_name ?? employee?.reportingManagerName ?? employee?.reportingManager ?? employee?.reporting_manager ?? '',
      reportingManagerId: employee?.reportingManagerId ?? employee?.reporting_manager_id ?? null,
      reporting_manager_id: employee?.reporting_manager_id ?? employee?.reportingManagerId ?? null,
      joiningDate: employee?.joiningDate ?? employee?.joining_date ?? '',
      joining_date: employee?.joining_date ?? employee?.joiningDate ?? '',
      company_name: employee?.company_name ?? employee?.companyName ?? '',
      companyName: employee?.companyName ?? employee?.company_name ?? '',
      companyId: employee?.company_id ?? employee?.companyId ?? null,
      company_id: employee?.company_id ?? employee?.companyId ?? null,
      employmentType: employee?.employmentType ?? employee?.employment_type ?? '',
      employment_type: employee?.employment_type ?? employee?.employmentType ?? '',
      workLocation: employee?.workLocation ?? employee?.work_location ?? '',
      work_location: employee?.work_location ?? employee?.workLocation ?? '',
      status: employee?.status ?? employee?.employment_status ?? 'ACTIVE',
      role: employee?.role ?? '',
      username: employee?.username ?? '',
      created_at: employee?.created_at ?? '',
      employeeId: employee?.employee_id ?? employee?.employeeId ?? '',
      onboardingStatus: employee?.onboarding_status ?? employee?.onboardingStatus ?? 'PENDING',
      custom_location_allowed: employee?.custom_location_allowed,
      custom_latitude: employee?.custom_latitude,
      custom_longitude: employee?.custom_longitude,
      custom_radius: employee?.custom_radius,
      dob: employee?.dob ?? employee?.date_of_birth ?? employee?.dateOfBirth ?? '',
      dateOfBirth: employee?.dob ?? employee?.date_of_birth ?? employee?.dateOfBirth ?? '',
      gender: employee?.gender ? String(employee.gender).toUpperCase() : null,
      profilePicture: employee?.profile_picture ?? employee?.profilePicture ?? ''
    };
  }
}
