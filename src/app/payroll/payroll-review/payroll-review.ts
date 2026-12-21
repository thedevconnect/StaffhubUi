import { ChangeDetectionStrategy, ChangeDetectorRef, Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { BreadcrumbModule } from 'primeng/breadcrumb';
import { ButtonModule } from 'primeng/button';
import { DrawerModule } from 'primeng/drawer';
import { TableModule } from 'primeng/table';
import { ToastModule } from 'primeng/toast';
import { MessageService } from 'primeng/api';
import { PayrollService } from '../../shared/services/payroll.service';
import { PayrollRun, PayrollRunEmployee } from '../../shared/models/payroll.model';

@Component({
  selector: 'app-payroll-review',
  standalone: true,
  imports: [CommonModule, FormsModule, BreadcrumbModule, ButtonModule, DrawerModule, TableModule, ToastModule],
  providers: [MessageService],
  templateUrl: './payroll-review.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PayrollReviewComponent implements OnInit {
  private readonly payrollService = inject(PayrollService);
  private readonly messageService = inject(MessageService);
  private readonly cdr = inject(ChangeDetectorRef);

  breadcrumbItems = [
    { label: 'Payroll', icon: 'pi pi-money-bill', routerLink: '/payroll/payroll-dashboard' },
    { label: 'Payroll Review' },
  ];

  runs: PayrollRun[] = [];
  selectedRunId: number | null = null;
  selectedRun: PayrollRun | null = null;
  loading = false;
  search = '';
  deptFilter = 'ALL';

  showDetailDrawer = false;
  selectedEmp: PayrollRunEmployee | null = null;

  ngOnInit(): void {
    this.loadRuns();
  }

  loadRuns(): void {
    this.loading = true;
    this.cdr.markForCheck();
    this.payrollService.listPayrollRuns().subscribe({
      next: (res) => {
        this.runs = (res?.data || []).filter((r) => r.status !== 'Cancelled');
        if (this.runs.length && !this.selectedRunId) {
          this.selectedRunId = this.runs[0].id;
          this.loadRunDetails();
        } else {
          this.loading = false;
          this.cdr.markForCheck();
        }
      },
      error: (err) => {
        this.loading = false;
        this.messageService.add({ severity: 'error', summary: 'Error', detail: err?.error?.message || 'Failed to load runs.' });
        this.cdr.markForCheck();
      },
    });
  }

  loadRunDetails(): void {
    if (!this.selectedRunId) return;
    this.loading = true;
    this.cdr.markForCheck();
    this.payrollService.getPayrollRunById(this.selectedRunId).subscribe({
      next: (res) => {
        this.loading = false;
        this.selectedRun = res?.data || null;
        this.cdr.markForCheck();
      },
      error: (err) => {
        this.loading = false;
        this.messageService.add({ severity: 'error', summary: 'Error', detail: err?.error?.message || 'Failed to load run details.' });
        this.cdr.markForCheck();
      },
    });
  }

  get departments(): string[] {
    return Array.from(new Set((this.selectedRun?.employees || []).map((e) => e.department).filter(Boolean))).sort();
  }

  get filteredEmployees(): PayrollRunEmployee[] {
    const q = this.search.trim().toLowerCase();
    return (this.selectedRun?.employees || []).filter((e) => {
      if (this.deptFilter !== 'ALL' && e.department !== this.deptFilter) return false;
      if (!q) return true;
      return `${e.employee_name} ${e.employee_code} ${e.department} ${e.designation}`.toLowerCase().includes(q);
    });
  }

  openEmployeeDetail(emp: PayrollRunEmployee): void {
    this.selectedEmp = emp;
    this.showDetailDrawer = true;
    this.cdr.markForCheck();
  }

  netVariance(emp: PayrollRunEmployee): number | null {
    if (emp.previous_net_payable === null || emp.previous_net_payable === undefined) return null;
    return Number(emp.net_payable || 0) - Number(emp.previous_net_payable || 0);
  }
}
