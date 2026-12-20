import { ChangeDetectionStrategy, ChangeDetectorRef, Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { TableModule } from 'primeng/table';
import { BreadcrumbModule } from 'primeng/breadcrumb';
import { ButtonModule } from 'primeng/button';
import { SelectModule } from 'primeng/select';
import { ToastModule } from 'primeng/toast';
import { MessageService } from 'primeng/api';
import { PayrollService } from '../../shared/services/payroll.service';

@Component({
  selector: 'app-payroll-dashboard',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    RouterLink,
    TableModule,
    BreadcrumbModule,
    ButtonModule,
    SelectModule,
    ToastModule,
  ],
  providers: [MessageService],
  templateUrl: './payroll-dashboard.html',
  styleUrl: './payroll-dashboard.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PayrollDashboard implements OnInit {
  private readonly payrollService = inject(PayrollService);
  private readonly messageService = inject(MessageService);
  private readonly cdr = inject(ChangeDetectorRef);

  breadcrumbItems = [
    { label: 'Payroll', icon: 'pi pi-money-bill', routerLink: '/payroll/payroll-dashboard' },
    { label: 'Dashboard' },
  ];

  months = [
    { label: 'January', value: 1 }, { label: 'February', value: 2 }, { label: 'March', value: 3 },
    { label: 'April', value: 4 }, { label: 'May', value: 5 }, { label: 'June', value: 6 },
    { label: 'July', value: 7 }, { label: 'August', value: 8 }, { label: 'September', value: 9 },
    { label: 'October', value: 10 }, { label: 'November', value: 11 }, { label: 'December', value: 12 },
  ];
  years: Array<{ label: string; value: number }> = [];

  selectedMonth = new Date().getMonth() + 1;
  selectedYear = new Date().getFullYear();

  readonly Math = Math;
  loading = false;
  errorMsg = '';
  dashboard: any = null;
  activeAlertTab: 'missingSalary' | 'missingBank' | 'pendingApprovals' | 'onHold' = 'missingSalary';
  deptSearch = '';

  quickLinks = [
    { label: 'Run Payroll', desc: 'Calculate, preview & submit monthly run', route: '/payroll/payroll-processing', icon: 'pi-play-circle', bg: 'bg-indigo-600' },
    { label: 'Salary Structures', desc: 'CTC templates & breakup builder', route: '/payroll/salary-structures', icon: 'pi-sitemap', bg: 'bg-violet-600' },
    { label: 'Employee Salaries', desc: 'Assign, revise, hold & release salaries', route: '/payroll/employee-salaries', icon: 'pi-users', bg: 'bg-blue-600' },
    { label: 'Approvals & Payout', desc: 'Approve runs & confirm bank payout', route: '/payroll/payroll-approvals', icon: 'pi-check-circle', bg: 'bg-emerald-600' },
    { label: 'Payslips', desc: 'Preview & download PDF payslips', route: '/payroll/payslips', icon: 'pi-file-pdf', bg: 'bg-rose-600' },
    { label: 'Payroll Reports', desc: 'PF, ESI, TDS, LOP, Bank & Register', route: '/payroll/payroll-reports', icon: 'pi-chart-bar', bg: 'bg-amber-600' },
  ];

  constructor() {
    for (let y = this.selectedYear - 2; y <= this.selectedYear + 1; y += 1) {
      this.years.push({ label: String(y), value: y });
    }
  }

  ngOnInit(): void {
    this.loadDashboard();
  }

  loadDashboard(): void {
    this.loading = true;
    this.errorMsg = '';
    this.cdr.markForCheck();

    this.payrollService.getEnterpriseDashboard(this.selectedMonth, this.selectedYear).subscribe({
      next: (res) => {
        this.loading = false;
        if (res?.success) {
          this.dashboard = res.data;
        } else {
          this.errorMsg = res?.message || 'Unable to load payroll dashboard.';
        }
        this.cdr.markForCheck();
      },
      error: (err) => {
        this.loading = false;
        this.errorMsg = err?.error?.message || 'Failed to fetch payroll dashboard data.';
        this.messageService.add({ severity: 'error', summary: 'Dashboard Error', detail: this.errorMsg });
        this.cdr.markForCheck();
      },
    });
  }

  get currencySymbol(): string {
    return this.dashboard?.currency?.symbol || '₹';
  }

  get maxTrendCost(): number {
    const trends: any[] = this.dashboard?.costTrends || [];
    return Math.max(1, ...trends.map((t) => Number(t.totalCost || 0)));
  }

  get filteredDepartments(): any[] {
    const list: any[] = this.dashboard?.departmentExpenses || [];
    const q = this.deptSearch.trim().toLowerCase();
    if (!q) return list;
    return list.filter((d) => String(d.department || '').toLowerCase().includes(q));
  }

  statusBadgeClass(status: string): string {
    switch (status) {
      case 'Paid': return 'bg-emerald-100 text-emerald-800 border-emerald-200';
      case 'Approved': return 'bg-blue-100 text-blue-800 border-blue-200';
      case 'Pending Approval': return 'bg-amber-100 text-amber-800 border-amber-200';
      case 'Rejected': return 'bg-rose-100 text-rose-800 border-rose-200';
      case 'Draft': return 'bg-slate-100 text-slate-700 border-slate-200';
      default: return 'bg-slate-100 text-slate-500 border-slate-200';
    }
  }
}
