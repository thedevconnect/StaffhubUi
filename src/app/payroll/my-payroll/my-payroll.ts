import { ChangeDetectionStrategy, ChangeDetectorRef, Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { BreadcrumbModule } from 'primeng/breadcrumb';
import { ButtonModule } from 'primeng/button';
import { DialogModule } from 'primeng/dialog';
import { TableModule } from 'primeng/table';
import { ToastModule } from 'primeng/toast';
import { MessageService } from 'primeng/api';
import { saveAs } from 'file-saver';
import { PayrollService } from '../../shared/services/payroll.service';

@Component({
  selector: 'app-my-payroll',
  standalone: true,
  imports: [CommonModule, BreadcrumbModule, ButtonModule, DialogModule, TableModule, ToastModule],
  providers: [MessageService],
  templateUrl: './my-payroll.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MyPayrollComponent implements OnInit {
  private readonly payrollService = inject(PayrollService);
  private readonly messageService = inject(MessageService);
  private readonly cdr = inject(ChangeDetectorRef);

  breadcrumbItems = [
    { label: 'ESS', icon: 'pi pi-user', routerLink: '/ess/ess-dashboard' },
    { label: 'My Salary & Payslips' },
  ];

  loading = false;
  data: any = null;
  activeTab: 'structure' | 'payslips' | 'history' = 'structure';
  showPreviewModal = false;
  previewSnap: any = null;

  ngOnInit(): void {
    this.loadMyPayroll();
  }

  loadMyPayroll(): void {
    this.loading = true;
    this.cdr.markForCheck();
    this.payrollService.getMyPayroll().subscribe({
      next: (res) => {
        this.loading = false;
        this.data = res?.data || null;
        this.cdr.markForCheck();
      },
      error: (err) => {
        this.loading = false;
        this.messageService.add({ severity: 'error', summary: 'Error', detail: err?.error?.message || 'Unable to load your salary details.' });
        this.cdr.markForCheck();
      },
    });
  }

  get symbol(): string {
    return this.data?.currency?.symbol || '₹';
  }

  previewPayslip(p: any): void {
    this.payrollService.getPayslipDetail(p.id).subscribe({
      next: (res) => {
        this.previewSnap = res?.data?.snapshot || null;
        this.showPreviewModal = true;
        this.cdr.markForCheck();
      },
      error: (err) => {
        this.messageService.add({ severity: 'error', summary: 'Error', detail: err?.error?.message || 'Could not preview payslip.' });
      },
    });
  }

  downloadPayslip(p: any): void {
    this.payrollService.downloadPayslipPdf(p.id).subscribe({
      next: (blob) => {
        saveAs(blob, `${p.payslip_number}.pdf`);
        this.messageService.add({ severity: 'success', summary: 'Downloaded', detail: 'Your PDF payslip has been downloaded.' });
      },
      error: (err) => {
        this.messageService.add({ severity: 'error', summary: 'Error', detail: err?.error?.message || 'Download failed.' });
      },
    });
  }
}
