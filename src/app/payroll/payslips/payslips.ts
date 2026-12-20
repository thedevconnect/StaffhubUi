import { ChangeDetectionStrategy, ChangeDetectorRef, Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { BreadcrumbModule } from 'primeng/breadcrumb';
import { ButtonModule } from 'primeng/button';
import { DialogModule } from 'primeng/dialog';
import { TableModule } from 'primeng/table';
import { ToastModule } from 'primeng/toast';
import { MessageService } from 'primeng/api';
import { saveAs } from 'file-saver';
import { PayrollService } from '../../shared/services/payroll.service';
import { EmployeePayslip } from '../../shared/models/payroll.model';

@Component({
  selector: 'app-payslips',
  standalone: true,
  imports: [CommonModule, FormsModule, BreadcrumbModule, ButtonModule, DialogModule, TableModule, ToastModule],
  providers: [MessageService],
  templateUrl: './payslips.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PayslipsComponent implements OnInit {
  private readonly payrollService = inject(PayrollService);
  private readonly messageService = inject(MessageService);
  private readonly cdr = inject(ChangeDetectorRef);

  breadcrumbItems = [
    { label: 'Payroll', icon: 'pi pi-money-bill', routerLink: '/payroll/payroll-dashboard' },
    { label: 'Payslips' },
  ];

  selectedMonth: number | null = null;
  selectedYear = new Date().getFullYear();
  months = [
    { label: 'All Months', value: null },
    { label: 'January', value: 1 }, { label: 'February', value: 2 }, { label: 'March', value: 3 },
    { label: 'April', value: 4 }, { label: 'May', value: 5 }, { label: 'June', value: 6 },
    { label: 'July', value: 7 }, { label: 'August', value: 8 }, { label: 'September', value: 9 },
    { label: 'October', value: 10 }, { label: 'November', value: 11 }, { label: 'December', value: 12 },
  ];
  years = [this.selectedYear - 1, this.selectedYear, this.selectedYear + 1];

  payslips: EmployeePayslip[] = [];
  loading = false;
  downloadingBulk = false;
  search = '';

  showPreviewModal = false;
  previewSnap: any = null;

  ngOnInit(): void {
    this.loadPayslips();
  }

  loadPayslips(): void {
    this.loading = true;
    this.cdr.markForCheck();
    this.payrollService.listPayslips({
      month: this.selectedMonth || undefined,
      year: this.selectedYear,
    }).subscribe({
      next: (res) => {
        this.loading = false;
        this.payslips = res?.data || [];
        this.cdr.markForCheck();
      },
      error: (err) => {
        this.loading = false;
        this.messageService.add({ severity: 'error', summary: 'Error', detail: err?.error?.message || 'Failed to load payslips.' });
        this.cdr.markForCheck();
      },
    });
  }

  get filteredPayslips(): EmployeePayslip[] {
    const q = this.search.trim().toLowerCase();
    if (!q) return this.payslips;
    return this.payslips.filter((p) => `${p.employee_name} ${p.employee_code} ${p.payslip_number} ${p.department}`.toLowerCase().includes(q));
  }

  openPreview(p: EmployeePayslip): void {
    this.payrollService.getPayslipDetail(p.id).subscribe({
      next: (res) => {
        this.previewSnap = res?.data?.snapshot || null;
        this.showPreviewModal = true;
        this.cdr.markForCheck();
      },
      error: (err) => {
        this.messageService.add({ severity: 'error', summary: 'Error', detail: err?.error?.message || 'Unable to preview payslip.' });
      },
    });
  }

  downloadPdf(p: EmployeePayslip): void {
    this.payrollService.downloadPayslipPdf(p.id).subscribe({
      next: (blob) => {
        saveAs(blob, `${p.payslip_number}.pdf`);
        this.messageService.add({ severity: 'success', summary: 'Downloaded', detail: `${p.payslip_number}.pdf downloaded.` });
      },
      error: (err) => {
        this.messageService.add({ severity: 'error', summary: 'Download Failed', detail: err?.error?.message || 'Could not download PDF.' });
      },
    });
  }

  downloadBulkPdf(): void {
    this.downloadingBulk = true;
    this.cdr.markForCheck();
    this.payrollService.downloadBulkPayslipsPdf({
      month: this.selectedMonth || undefined,
      year: this.selectedYear,
    }).subscribe({
      next: (blob) => {
        this.downloadingBulk = false;
        saveAs(blob, `StaffHub_Bulk_Payslips_${this.selectedYear}_${this.selectedMonth || 'ALL'}.pdf`);
        this.messageService.add({ severity: 'success', summary: 'Bulk Download Ready', detail: 'Combined PDF payslips downloaded.' });
        this.cdr.markForCheck();
      },
      error: (err) => {
        this.downloadingBulk = false;
        this.messageService.add({ severity: 'error', summary: 'Error', detail: err?.error?.message || 'No payslips to download.' });
        this.cdr.markForCheck();
      },
    });
  }
}
