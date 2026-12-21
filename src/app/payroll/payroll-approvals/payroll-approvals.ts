import { ChangeDetectionStrategy, ChangeDetectorRef, Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { BreadcrumbModule } from 'primeng/breadcrumb';
import { ButtonModule } from 'primeng/button';
import { DialogModule } from 'primeng/dialog';
import { TableModule } from 'primeng/table';
import { ToastModule } from 'primeng/toast';
import { MessageService } from 'primeng/api';
import { PayrollService } from '../../shared/services/payroll.service';
import { PayrollRun } from '../../shared/models/payroll.model';

@Component({
  selector: 'app-payroll-approvals',
  standalone: true,
  imports: [CommonModule, FormsModule, BreadcrumbModule, ButtonModule, DialogModule, TableModule, ToastModule],
  providers: [MessageService],
  templateUrl: './payroll-approvals.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PayrollApprovalsComponent implements OnInit {
  private readonly payrollService = inject(PayrollService);
  private readonly messageService = inject(MessageService);
  private readonly cdr = inject(ChangeDetectorRef);

  breadcrumbItems = [
    { label: 'Payroll', icon: 'pi pi-money-bill', routerLink: '/payroll/payroll-dashboard' },
    { label: 'Payroll Approvals & Payout' },
  ];

  runs: PayrollRun[] = [];
  selectedRun: PayrollRun | null = null;
  statusFilter = 'ALL';
  loading = false;
  actionLoading = false;

  // Approve / Reject Modal
  showDecisionModal = false;
  decisionMode: 'APPROVE' | 'REJECT' = 'APPROVE';
  decisionRemarks = '';

  // Confirm Payment Modal
  showPaymentModal = false;
  paymentDate = new Date().toISOString().split('T')[0];
  paymentMode = 'BANK_TRANSFER';
  paymentReference = '';
  paymentNotes = '';

  ngOnInit(): void {
    this.loadRuns();
  }

  loadRuns(): void {
    this.loading = true;
    this.cdr.markForCheck();
    this.payrollService.listPayrollRuns().subscribe({
      next: (res) => {
        this.loading = false;
        this.runs = res?.data || [];
        if (this.selectedRun) {
          this.inspectRun(this.selectedRun.id);
        }
        this.cdr.markForCheck();
      },
      error: (err) => {
        this.loading = false;
        this.messageService.add({ severity: 'error', summary: 'Error', detail: err?.error?.message || 'Failed to load runs.' });
        this.cdr.markForCheck();
      },
    });
  }

  get filteredRuns(): PayrollRun[] {
    if (this.statusFilter === 'ALL') return this.runs;
    return this.runs.filter((r) => r.status === this.statusFilter);
  }

  inspectRun(runId: number): void {
    this.payrollService.getPayrollRunById(runId).subscribe({
      next: (res) => {
        this.selectedRun = res?.data || null;
        this.cdr.markForCheck();
      },
    });
  }

  openDecision(run: PayrollRun, mode: 'APPROVE' | 'REJECT'): void {
    this.selectedRun = run;
    this.decisionMode = mode;
    this.decisionRemarks = '';
    this.showDecisionModal = true;
    this.cdr.markForCheck();
  }

  submitDecision(): void {
    if (!this.selectedRun) return;
    if (this.decisionMode === 'REJECT' && !this.decisionRemarks.trim()) {
      this.messageService.add({ severity: 'warn', summary: 'Required', detail: 'Please provide a rejection reason.' });
      return;
    }
    this.actionLoading = true;
    this.cdr.markForCheck();
    const obs = this.decisionMode === 'APPROVE'
      ? this.payrollService.approvePayrollRun(this.selectedRun.id, this.decisionRemarks)
      : this.payrollService.rejectPayrollRun(this.selectedRun.id, this.decisionRemarks);

    obs.subscribe({
      next: (res) => {
        this.actionLoading = false;
        this.showDecisionModal = false;
        this.selectedRun = res?.data || null;
        this.messageService.add({ severity: 'success', summary: 'Success', detail: res?.message || 'Decision recorded.' });
        this.loadRuns();
        this.cdr.markForCheck();
      },
      error: (err) => {
        this.actionLoading = false;
        this.messageService.add({ severity: 'error', summary: 'Action Failed', detail: err?.error?.message || 'Could not process approval.' });
        this.cdr.markForCheck();
      },
    });
  }

  generatePayslips(run: PayrollRun): void {
    this.actionLoading = true;
    this.cdr.markForCheck();
    this.payrollService.generatePayslipsForRun(run.id).subscribe({
      next: (res) => {
        this.actionLoading = false;
        this.messageService.add({ severity: 'success', summary: 'Payslips Generated', detail: res?.message || 'Payslips ready.' });
        this.cdr.markForCheck();
      },
      error: (err) => {
        this.actionLoading = false;
        this.messageService.add({ severity: 'error', summary: 'Error', detail: err?.error?.message || 'Payslip generation failed.' });
        this.cdr.markForCheck();
      },
    });
  }

  openPaymentModal(run: PayrollRun): void {
    this.selectedRun = run;
    this.paymentDate = new Date().toISOString().split('T')[0];
    this.paymentMode = 'BANK_TRANSFER';
    this.paymentReference = `UTR-${run.run_code}`;
    this.paymentNotes = '';
    this.showPaymentModal = true;
    this.cdr.markForCheck();
  }

  confirmPayment(): void {
    if (!this.selectedRun) return;
    this.actionLoading = true;
    this.cdr.markForCheck();
    this.payrollService.confirmPayrollPayment(this.selectedRun.id, {
      payment_date: this.paymentDate,
      payment_mode: this.paymentMode,
      payment_reference: this.paymentReference,
      notes: this.paymentNotes,
    }).subscribe({
      next: (res) => {
        this.actionLoading = false;
        this.showPaymentModal = false;
        this.selectedRun = res?.data || null;
        this.messageService.add({ severity: 'success', summary: 'Marked Paid', detail: res?.message || 'Payment confirmed.' });
        this.loadRuns();
        this.cdr.markForCheck();
      },
      error: (err) => {
        this.actionLoading = false;
        this.messageService.add({ severity: 'error', summary: 'Payment Error', detail: err?.error?.message || 'Could not confirm payment.' });
        this.cdr.markForCheck();
      },
    });
  }

  badgeClass(st: string): string {
    switch (st) {
      case 'Paid': return 'bg-emerald-100 text-emerald-700';
      case 'Approved': return 'bg-blue-100 text-blue-700';
      case 'Pending Approval': return 'bg-amber-100 text-amber-800';
      case 'Rejected': return 'bg-rose-100 text-rose-700';
      default: return 'bg-slate-100 text-slate-700';
    }
  }
}
