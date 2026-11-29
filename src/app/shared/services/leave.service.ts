import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';

export interface LeaveRequest {
  id: number;
  company_id: number;
  employee_id: number;
  leave_type: string;
  session?: string;
  start_date: string;
  end_date: string;
  reason: string;
  status: string;
  employee_name?: string;
  employee_code?: string;
}

@Injectable({
  providedIn: 'root'
})
export class LeaveService {
  private readonly apiBase = environment.apiBaseUrl;

  constructor(private readonly http: HttpClient) { }

  getLeaves(selfOnly: boolean = false): Observable<{ success: boolean; data: LeaveRequest[] }> {
    const url = selfOnly ? `${this.apiBase}/api/leaves?self=true` : `${this.apiBase}/api/leaves`;
    return this.http.get<{ success: boolean; data: LeaveRequest[] }>(url);
  }

  getShortLeaves(employeeId?: number | string): Observable<{ success: boolean; data: any[] }> {
    const url = employeeId
      ? `${this.apiBase}/api/short-leaves?employeeId=${employeeId}`
      : `${this.apiBase}/api/short-leaves`;
    return this.http.get<{ success: boolean; data: any[] }>(url);
  }

  getTeamLeaves(): Observable<{ success: boolean; data: LeaveRequest[] }> {
    return this.http.get<{ success: boolean; data: LeaveRequest[] }>(`${this.apiBase}/api/leaves/team`);
  }

  getLeaveById(id: number | string): Observable<{ success: boolean; data: LeaveRequest }> {
    return this.http.get<{ success: boolean; data: LeaveRequest }>(`${this.apiBase}/api/leaves/${id}`);
  }

  updateLeave(id: number | string, data: { leaveType: string; startDate: string; endDate: string; reason: string; status: string; remarks?: string; session?: string }): Observable<any> {
    return this.http.put<any>(`${this.apiBase}/api/leaves/${id}`, data);
  }

  updateLeaveStatus(id: number | string, status: 'APPROVED' | 'REJECTED', remarks?: string): Observable<any> {
    return this.http.put<any>(`${this.apiBase}/api/leaves/${id}/status`, { status, remarks });
  }

  createLeave(data: { leaveType: string; startDate: string; endDate: string; reason: string; session?: string; employeeId?: number | string; autoApprove?: boolean; remarks?: string }): Observable<any> {
    return this.http.post<any>(`${this.apiBase}/api/leaves`, data);
  }

  deleteLeave(id: number | string): Observable<any> {
    return this.http.delete<any>(`${this.apiBase}/api/leaves/${id}`);
  }

  getLeaveHistory(id: number | string): Observable<any> {
    return this.http.get<any>(`${this.apiBase}/api/leaves/${id}/history`);
  }

  getLeaveBalances(employeeId?: number): Observable<{ success: boolean; data: any }> {
    const url = employeeId 
      ? `${this.apiBase}/api/leaves/balances?employeeId=${employeeId}`
      : `${this.apiBase}/api/leaves/balances`;
    return this.http.get<{ success: boolean; data: any }>(url);
  }

  getCompanyLeaveSummary(): Observable<{ success: boolean; data: any[] }> {
    return this.http.get<{ success: boolean; data: any[] }>(`${this.apiBase}/api/leaves/company-summary`);
  }

  getTeamLeaveSummary(): Observable<{ success: boolean; data: any[] }> {
    return this.http.get<{ success: boolean; data: any[] }>(`${this.apiBase}/api/leaves/team-summary`);
  }

  triggerMonthlyCredit(monthYear?: string): Observable<any> {
    return this.http.post<any>(`${this.apiBase}/api/leaves/credit-monthly`, { monthYear });
  }

  adjustLeaveBalance(data: { employeeId: number | string; earnedLeave: number; casualLeave: number; sickLeave: number; lossOfPay: number; parentalLeave?: number; maternityLeave?: number; paternityLeave?: number; reason?: string }): Observable<any> {
    return this.http.post<any>(`${this.apiBase}/api/leaves/adjust-balance`, data);
  }

  getLeaveBalanceHistory(employeeId: number | string): Observable<{ success: boolean; data: any[] }> {
    return this.http.get<{ success: boolean; data: any[] }>(`${this.apiBase}/api/leaves/balance-history/${employeeId}`);
  }
}
