import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';

export interface AttendanceRecord {
  attendanceId: number;
  id: number;
  company_id: number;
  employee_id: number;
  attendance_date: string;
  swipe_in: string;
  swipe_out: string | null;
  attendance_status: string;
  ip_address: string | null;
  latitude: number | null;
  longitude: number | null;
  location_address: string | null;
  device_name: string | null;
  device_id?: string | null;
  browser_name: string | null;
  os_name: string | null;
  notes: string | null;
  total_work_minutes: number | null;
  swipe_in_address?: string | null;
  swipe_in_latitude?: number | null;
  swipe_in_longitude?: number | null;
  swipe_out_address?: string | null;
  swipe_out_latitude?: number | null;
  swipe_out_longitude?: number | null;
}

export interface DashboardSummary {
  presentDays: number;
  absentDays: number;
  lateDays: number;
  halfDays: number;
  totalWorkingMinutes: number;
}

export interface SwipeLog {
  id: number;
  company_id: number;
  employee_id: number;
  attendance_id: number;
  action: string;
  swipe_time: string;
  ip_address: string | null;
  latitude: number | null;
  longitude: number | null;
  location_address: string | null;
  device_name: string | null;
  browser_name: string | null;
  os_name: string | null;
  user_agent: string | null;
  employee_name: string;
}

export interface PaginationMeta {
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface ApiResponse<T> {
  success: boolean;
  message: string;
  data: T;
  pagination?: PaginationMeta;
}

@Injectable({
  providedIn: 'root'
})
export class AttendanceService {
  private readonly apiBase = environment.apiBaseUrl;

  constructor(private readonly http: HttpClient) { }

  getTodayRecord(): Observable<ApiResponse<AttendanceRecord | null>> {
    return this.http.get<ApiResponse<AttendanceRecord | null>>(`${this.apiBase}/api/attendance/today`);
  }

  swipeIn(data?: Partial<AttendanceRecord>): Observable<ApiResponse<AttendanceRecord>> {
    return this.http.post<ApiResponse<AttendanceRecord>>(`${this.apiBase}/api/attendance/swipe-in`, data || {});
  }

  swipeOut(data?: { notes?: string }): Observable<ApiResponse<AttendanceRecord>> {
    return this.http.post<ApiResponse<AttendanceRecord>>(`${this.apiBase}/api/attendance/swipe-out`, data || {});
  }

  getHistory(page?: number, limit?: number, search?: string, startDate?: string, endDate?: string): Observable<ApiResponse<AttendanceRecord[]>> {
    const params: string[] = [];
    if (page) params.push(`page=${page}`);
    if (limit) params.push(`limit=${limit}`);
    if (search) params.push(`search=${encodeURIComponent(search)}`);
    if (startDate) params.push(`startDate=${encodeURIComponent(startDate)}`);
    if (endDate) params.push(`endDate=${encodeURIComponent(endDate)}`);
    const queryString = params.length > 0 ? `?${params.join('&')}` : '';
    return this.http.get<ApiResponse<AttendanceRecord[]>>(`${this.apiBase}/api/attendance/history${queryString}`);
  }

  getEmployeeHistory(employeeId: number | string, page?: number, limit?: number, search?: string): Observable<ApiResponse<AttendanceRecord[]>> {
    const params: string[] = [];
    if (page) params.push(`page=${page}`);
    if (limit) params.push(`limit=${limit}`);
    if (search) params.push(`search=${encodeURIComponent(search)}`);
    const queryString = params.length > 0 ? `?${params.join('&')}` : '';
    return this.http.get<ApiResponse<AttendanceRecord[]>>(`${this.apiBase}/api/attendance/employee-history/${employeeId}${queryString}`);
  }

  getDashboardSummary(): Observable<ApiResponse<DashboardSummary>> {
    return this.http.get<ApiResponse<DashboardSummary>>(`${this.apiBase}/api/attendance/dashboard-summary`);
  }

  getAllLogs(): Observable<ApiResponse<SwipeLog[]>> {
    return this.http.get<ApiResponse<SwipeLog[]>>(`${this.apiBase}/api/attendance/logs`);
  }

  getHolidays(page?: number, limit?: number, search?: string): Observable<any> {
    let params = '';
    if (page && limit) {
      params = `?page=${page}&limit=${limit}`;
      if (search) {
        params += `&search=${search}`;
      }
    } else if (search) {
      params = `?search=${search}`;
    }
    return this.http.get<any>(`${this.apiBase}/api/holidays${params}`);
  }

  submitRegularization(data: any): Observable<any> {
    return this.http.post<any>(`${this.apiBase}/api/attendance-regularization`, data);
  }

  submitBulkRegularizations(data: {
    entries?: Array<{
      attendanceDate: string;
      correctionType: string;
      checkIn: string;
      checkOut: string;
      reason: string;
      attachmentUrl?: string | null;
    }>;
    dates?: string[];
    correctionType?: string;
    checkIn?: string;
    checkOut?: string;
    reason?: string;
    attachmentUrl?: string | null;
    employeeId?: number;
    autoApprove?: boolean;
    managerRemarks?: string;
  }): Observable<any> {
    return this.http.post<any>(`${this.apiBase}/api/attendance-regularization/bulk`, data);
  }

  getMyRegularizations(): Observable<any> {
    return this.http.get<any>(`${this.apiBase}/api/attendance-regularization/my-requests`);
  }

  updateRegularization(id: string | number, data: any): Observable<any> {
    return this.http.put<any>(`${this.apiBase}/api/attendance-regularization/${id}`, data);
  }

  deleteRegularization(id: string | number): Observable<any> {
    return this.http.delete<any>(`${this.apiBase}/api/attendance-regularization/${id}`);
  }

  checkIncompleteAttendance(): Observable<ApiResponse<any>> {
    return this.http.get<ApiResponse<any>>(`${this.apiBase}/api/attendance/incomplete-status`);
  }

  getCompanyRegularizations(page: number = 1, limit: number = 10, status: string = 'PENDING', search: string = ''): Observable<any> {
    return this.http.get<any>(`${this.apiBase}/api/attendance-regularization?page=${page}&limit=${limit}&status=${status}&search=${search}`);
  }

  getTeamRegularizations(page: number = 1, limit: number = 100, status: string = 'All', search: string = ''): Observable<any> {
    const statusParam = status === 'All' ? '' : status;
    return this.http.get<any>(`${this.apiBase}/api/attendance-regularization/team-requests?page=${page}&limit=${limit}&status=${encodeURIComponent(statusParam)}&search=${encodeURIComponent(search)}`);
  }

  updateRegularizationStatus(
    requestId: number | string,
    status: 'Approved' | 'Rejected',
    hrRemarks?: string,
    managerRemarks?: string,
    actionAs?: 'manager' | 'hr'
  ): Observable<any> {
    return this.http.put<any>(`${this.apiBase}/api/attendance-regularization/${requestId}/status`, {
      status,
      hrRemarks,
      managerRemarks,
      actionAs
    });
  }

  bulkUpdateRegularizationStatus(payload: {
    requestIds: number[];
    status: 'Approved' | 'Rejected';
    hrRemarks?: string;
    managerRemarks?: string;
    actionAs?: 'manager' | 'hr';
  }): Observable<any> {
    return this.http.put<any>(`${this.apiBase}/api/attendance-regularization/bulk-status`, payload);
  }

  getRegularizationHistory(id: number | string): Observable<any> {
    return this.http.get<any>(`${this.apiBase}/api/attendance-regularization/${id}/history`);
  }

  getHRDashboardSummary(date?: string): Observable<ApiResponse<any>> {
    const query = date ? `?date=${date}` : '';
    return this.http.get<ApiResponse<any>>(`${this.apiBase}/api/attendance/hr-dashboard-summary${query}`);
  }

  getHRDashboardDetails(category: string, date?: string): Observable<ApiResponse<any[]>> {
    let query = `?category=${category}`;
    if (date) {
      query += `&date=${date}`;
    }
    return this.http.get<ApiResponse<any[]>>(`${this.apiBase}/api/attendance/hr-dashboard-details${query}`);
  }

  getHRDashboardChart(): Observable<ApiResponse<any[]>> {
    return this.http.get<ApiResponse<any[]>>(`${this.apiBase}/api/attendance/hr-dashboard-chart`);
  }

  getOfficeLocation(): Observable<ApiResponse<any>> {
    return this.http.get<ApiResponse<any>>(`${this.apiBase}/api/attendance/office-location`);
  }

  updateDailyAttendance(data: any): Observable<ApiResponse<any>> {
    return this.http.put<ApiResponse<any>>(`${this.apiBase}/api/attendance/update-daily`, data);
  }

  getTeamReportingsAttendance(date?: string): Observable<ApiResponse<any[]>> {
    const query = date ? `?date=${date}` : '';
    return this.http.get<ApiResponse<any[]>>(`${this.apiBase}/api/attendance/team-reportings${query}`);
  }
}
