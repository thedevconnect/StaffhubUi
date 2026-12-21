import { ChangeDetectionStrategy, ChangeDetectorRef, Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { BreadcrumbModule } from 'primeng/breadcrumb';
import { ButtonModule } from 'primeng/button';
import { TableModule } from 'primeng/table';
import { ToastModule } from 'primeng/toast';
import { MessageService } from 'primeng/api';
import * as ExcelJS from 'exceljs';
import { saveAs } from 'file-saver';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { PayrollService } from '../../shared/services/payroll.service';
import { PayrollReportResponse } from '../../shared/models/payroll.model';

@Component({
  selector: 'app-payroll-reports',
  standalone: true,
  imports: [CommonModule, FormsModule, BreadcrumbModule, ButtonModule, TableModule, ToastModule],
  providers: [MessageService],
  templateUrl: './payroll-reports.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PayrollReportsComponent implements OnInit {
  private readonly payrollService = inject(PayrollService);
  private readonly messageService = inject(MessageService);
  private readonly cdr = inject(ChangeDetectorRef);

  breadcrumbItems = [
    { label: 'Payroll', icon: 'pi pi-money-bill', routerLink: '/payroll/payroll-dashboard' },
    { label: 'Payroll Reports' },
  ];

  reportCatalog = [
    { key: 'monthly-payroll', label: 'Monthly Payroll Report', group: 'Core' },
    { key: 'employee-salary', label: 'Employee-Wise Salary Report', group: 'Core' },
    { key: 'department-payroll', label: 'Department-Wise Payroll', group: 'Core' },
    { key: 'salary-register', label: 'Salary Register', group: 'Core' },
    { key: 'earnings', label: 'Earnings Report', group: 'Breakup' },
    { key: 'deductions', label: 'Deductions Report', group: 'Breakup' },
    { key: 'employer-contribution', label: 'Employer Contributions', group: 'Breakup' },
    { key: 'pf', label: 'PF Statutory Report', group: 'Statutory' },
    { key: 'esi', label: 'ESI Statutory Report', group: 'Statutory' },
    { key: 'tds', label: 'TDS Tax Report', group: 'Statutory' },
    { key: 'lop', label: 'Loss of Pay (LOP) Report', group: 'Operations' },
    { key: 'arrears', label: 'Arrears & Adjustments', group: 'Operations' },
    { key: 'bank-transfer', label: 'Bank Transfer Statement', group: 'Payout' },
    { key: 'payroll-cost', label: 'Payroll Cost Analysis', group: 'Analytics' },
    { key: 'payroll-history', label: 'Payroll History', group: 'Analytics' },
  ];

  selectedReport = 'monthly-payroll';
  selectedMonth: number | null = new Date().getMonth() + 1;
  selectedYear = new Date().getFullYear();
  department = '';
  search = '';

  months = [
    { label: 'All Months', value: null },
    { label: 'January', value: 1 }, { label: 'February', value: 2 }, { label: 'March', value: 3 },
    { label: 'April', value: 4 }, { label: 'May', value: 5 }, { label: 'June', value: 6 },
    { label: 'July', value: 7 }, { label: 'August', value: 8 }, { label: 'September', value: 9 },
    { label: 'October', value: 10 }, { label: 'November', value: 11 }, { label: 'December', value: 12 },
  ];
  years = [this.selectedYear - 1, this.selectedYear, this.selectedYear + 1];

  loading = false;
  reportData: PayrollReportResponse | null = null;

  ngOnInit(): void {
    this.loadReport();
  }

  selectReport(key: string): void {
    this.selectedReport = key;
    this.loadReport();
  }

  loadReport(): void {
    this.loading = true;
    this.cdr.markForCheck();
    this.payrollService.getPayrollReport(this.selectedReport, {
      month: this.selectedMonth || undefined,
      year: this.selectedYear,
      department: this.department.trim() || undefined,
    }).subscribe({
      next: (res) => {
        this.loading = false;
        this.reportData = res?.data || null;
        this.cdr.markForCheck();
      },
      error: (err) => {
        this.loading = false;
        this.messageService.add({ severity: 'error', summary: 'Report Error', detail: err?.error?.message || 'Failed to generate report.' });
        this.cdr.markForCheck();
      },
    });
  }

  get filteredRows(): Record<string, any>[] {
    const rows = this.reportData?.rows || [];
    const q = this.search.trim().toLowerCase();
    if (!q) return rows;
    return rows.filter((r) => JSON.stringify(r).toLowerCase().includes(q));
  }

  exportCsv(): void {
    this.payrollService.downloadPayrollReportCsv(this.selectedReport, {
      month: this.selectedMonth || undefined,
      year: this.selectedYear,
      department: this.department.trim() || undefined,
    }).subscribe({
      next: (blob) => {
        saveAs(blob, `StaffHub_${this.selectedReport}_${this.selectedYear}_${this.selectedMonth || 'ALL'}.csv`);
        this.messageService.add({ severity: 'success', summary: 'CSV Exported', detail: 'Report exported to CSV.' });
      },
      error: () => {
        this.messageService.add({ severity: 'error', summary: 'Export Error', detail: 'CSV download failed.' });
      },
    });
  }

  async exportExcel(): Promise<void> {
    if (!this.reportData || !this.filteredRows.length) return;
    const wb = new ExcelJS.Workbook();
    const ws = wb.addWorksheet(this.reportData.title.slice(0, 30));
    ws.addRow(this.reportData.columns.map((c) => c.label));
    const headerRow = ws.getRow(1);
    headerRow.font = { bold: true, color: { argb: 'FFFFFFFF' } };
    headerRow.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1E1B4B' } };

    for (const row of this.filteredRows) {
      ws.addRow(this.reportData.columns.map((c) => row[c.key] ?? ''));
    }
    ws.columns.forEach((col) => { col.width = 18; });

    const buffer = await wb.xlsx.writeBuffer();
    const blob = new Blob([buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
    saveAs(blob, `StaffHub_${this.selectedReport}_${this.selectedYear}_${this.selectedMonth || 'ALL'}.xlsx`);
    this.messageService.add({ severity: 'success', summary: 'Excel Exported', detail: 'Report exported to Excel (.xlsx).' });
  }

  exportPdf(): void {
    if (!this.reportData || !this.filteredRows.length) return;
    const doc = new jsPDF('l', 'mm', 'a4');
    doc.setFontSize(14);
    doc.text(this.reportData.title, 14, 14);
    doc.setFontSize(9);
    doc.text(`Period: ${this.selectedMonth ? this.selectedMonth + '/' : ''}${this.selectedYear}  |  Records: ${this.filteredRows.length}`, 14, 21);

    autoTable(doc, {
      startY: 26,
      head: [this.reportData.columns.map((c) => c.label)],
      body: this.filteredRows.map((r) => this.reportData!.columns.map((c) => String(r[c.key] ?? ''))),
      theme: 'grid',
      styles: { fontSize: 7.5, cellPadding: 2.5 },
      headStyles: { fillColor: [30, 27, 75], textColor: [255, 255, 255] },
    });
    doc.save(`StaffHub_${this.selectedReport}_${this.selectedYear}_${this.selectedMonth || 'ALL'}.pdf`);
    this.messageService.add({ severity: 'success', summary: 'PDF Exported', detail: 'Report exported to PDF.' });
  }
}
