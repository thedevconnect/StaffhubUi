import { ChangeDetectionStrategy, ChangeDetectorRef, Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { BreadcrumbModule } from 'primeng/breadcrumb';
import { ButtonModule } from 'primeng/button';
import { TableModule } from 'primeng/table';
import { ToastModule } from 'primeng/toast';
import { MessageService } from 'primeng/api';
import { PayrollService } from '../../shared/services/payroll.service';
import { PayrollRun } from '../../shared/models/payroll.model';

@Component({
  selector: 'app-payroll-history',
  standalone: true,
  imports: [CommonModule, FormsModule, BreadcrumbModule, ButtonModule, TableModule, ToastModule],
  providers: [MessageService],
  templateUrl: './payroll-history.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PayrollHistoryComponent implements OnInit {
  private readonly payrollService = inject(PayrollService);
  private readonly messageService = inject(MessageService);
  private readonly cdr = inject(ChangeDetectorRef);

  breadcrumbItems = [
    { label: 'Payroll', icon: 'pi pi-money-bill', routerLink: '/payroll/payroll-dashboard' },
    { label: 'Payroll History & Audit Trail' },
  ];

  activeTab: 'runs' | 'audit' = 'runs';
  runs: PayrollRun[] = [];
  auditLogs: any[] = [];
  loading = false;
  search = '';

  ngOnInit(): void {
    this.loadData();
  }

  loadData(): void {
    this.loading = true;
    this.cdr.markForCheck();
    this.payrollService.listPayrollRuns().subscribe({
      next: (res) => {
        this.runs = res?.data || [];
        this.payrollService.getAuditLogs(undefined, 150).subscribe({
          next: (aRes) => {
            this.loading = false;
            this.auditLogs = aRes?.data || [];
            this.cdr.markForCheck();
          },
          error: () => {
            this.loading = false;
            this.cdr.markForCheck();
          },
        });
      },
      error: (err) => {
        this.loading = false;
        this.messageService.add({ severity: 'error', summary: 'Error', detail: err?.error?.message || 'Failed to load payroll history.' });
        this.cdr.markForCheck();
      },
    });
  }

  get filteredRuns(): PayrollRun[] {
    const q = this.search.trim().toLowerCase();
    if (!q) return this.runs;
    return this.runs.filter((r) => `${r.run_code} ${r.period_label} ${r.status} ${r.payment_reference || ''}`.toLowerCase().includes(q));
  }

  get filteredAuditLogs(): any[] {
    const q = this.search.trim().toLowerCase();
    if (!q) return this.auditLogs;
    return this.auditLogs.filter((l) => `${l.entity_type} ${l.action} ${l.actor_name} ${l.reason || ''}`.toLowerCase().includes(q));
  }
}
