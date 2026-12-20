import { ChangeDetectionStrategy, ChangeDetectorRef, Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { BreadcrumbModule } from 'primeng/breadcrumb';
import { ButtonModule } from 'primeng/button';
import { TableModule } from 'primeng/table';
import { ToastModule } from 'primeng/toast';
import { MessageService } from 'primeng/api';
import { PayrollService } from '../../shared/services/payroll.service';

@Component({
  selector: 'app-company-payroll-access',
  standalone: true,
  imports: [CommonModule, FormsModule, BreadcrumbModule, ButtonModule, TableModule, ToastModule],
  providers: [MessageService],
  templateUrl: './company-payroll-access.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CompanyPayrollAccessComponent implements OnInit {
  private readonly payrollService = inject(PayrollService);
  private readonly messageService = inject(MessageService);
  private readonly cdr = inject(ChangeDetectorRef);

  breadcrumbItems = [
    { label: 'Super Admin', icon: 'pi pi-shield', routerLink: '/superadmin/superadmin-dashboard' },
    { label: 'Company Payroll Access' },
  ];

  companies: any[] = [];
  loading = false;
  savingId: number | null = null;
  search = '';

  ngOnInit(): void {
    this.loadCompanies();
  }

  loadCompanies(): void {
    this.loading = true;
    this.cdr.markForCheck();
    this.payrollService.listCompaniesPayrollAccess().subscribe({
      next: (res) => {
        this.loading = false;
        this.companies = (res?.data || []).map((c: any) => ({ ...c, payroll_enabled: Boolean(Number(c.payroll_enabled)) }));
        this.cdr.markForCheck();
      },
      error: (err) => {
        this.loading = false;
        this.messageService.add({ severity: 'error', summary: 'Error', detail: err?.error?.message || 'Failed to load companies.' });
        this.cdr.markForCheck();
      },
    });
  }

  get filteredCompanies(): any[] {
    const q = this.search.trim().toLowerCase();
    if (!q) return this.companies;
    return this.companies.filter((c) => `${c.company_name} ${c.company_code} ${c.payroll_country}`.toLowerCase().includes(q));
  }

  saveCompany(c: any): void {
    this.savingId = c.id;
    this.cdr.markForCheck();
    this.payrollService.updateCompanyPayrollAccess(c.id, {
      payroll_enabled: c.payroll_enabled,
      payroll_country: c.payroll_country,
      payroll_state: c.payroll_state,
      payroll_currency: c.payroll_currency,
    }).subscribe({
      next: () => {
        this.savingId = null;
        this.messageService.add({ severity: 'success', summary: 'Saved', detail: `Updated payroll settings for ${c.company_name}.` });
        this.cdr.markForCheck();
      },
      error: (err) => {
        this.savingId = null;
        this.messageService.add({ severity: 'error', summary: 'Error', detail: err?.error?.message || 'Update failed.' });
        this.cdr.markForCheck();
      },
    });
  }
}
