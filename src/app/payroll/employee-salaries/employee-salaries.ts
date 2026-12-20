import { ChangeDetectionStrategy, ChangeDetectorRef, Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms';
import { BreadcrumbModule } from 'primeng/breadcrumb';
import { ButtonModule } from 'primeng/button';
import { DialogModule } from 'primeng/dialog';
import { DrawerModule } from 'primeng/drawer';
import { TableModule } from 'primeng/table';
import { ToastModule } from 'primeng/toast';
import { MessageService } from 'primeng/api';
import { PayrollService } from '../../shared/services/payroll.service';
import { EmployeeSalaryRow, SalaryBreakupPreview, SalaryStructure } from '../../shared/models/payroll.model';

@Component({
  selector: 'app-employee-salaries',
  standalone: true,
  imports: [CommonModule, FormsModule, ReactiveFormsModule, BreadcrumbModule, ButtonModule, DialogModule, DrawerModule, TableModule, ToastModule],
  providers: [MessageService],
  templateUrl: './employee-salaries.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class EmployeeSalariesComponent implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly payrollService = inject(PayrollService);
  private readonly messageService = inject(MessageService);
  private readonly cdr = inject(ChangeDetectorRef);

  breadcrumbItems = [
    { label: 'Payroll', icon: 'pi pi-money-bill', routerLink: '/payroll/payroll-dashboard' },
    { label: 'Employee Salaries' },
  ];

  employees: EmployeeSalaryRow[] = [];
  structures: SalaryStructure[] = [];
  loading = false;
  search = '';
  departmentFilter = 'ALL';
  statusFilter = 'ALL';

  // Assign / Revise modal
  showAssignModal = false;
  selectedEmployee: EmployeeSalaryRow | null = null;
  savingAssign = false;
  previewBreakup: SalaryBreakupPreview | null = null;
  previewing = false;

  // Hold / Release modal
  showHoldModal = false;
  holdAction: 'HOLD' | 'RELEASE' = 'HOLD';
  holdReason = '';
  savingHold = false;

  // Profile & Revision History Drawer
  showProfileDrawer = false;
  profileHistory: any[] = [];
  loadingProfile = false;

  assignForm = this.fb.group({
    structure_id: [null as number | null, Validators.required],
    annual_ctc: [0, [Validators.required, Validators.min(1)]],
    effective_from: [new Date().toISOString().split('T')[0], Validators.required],
    revision_type: ['INITIAL'],
    tax_regime: ['NEW'],
    pf_opted: [true],
    esi_applicable: [true],
    pt_applicable: [true],
    reason: [''],
  });

  ngOnInit(): void {
    this.loadAll();
  }

  loadAll(): void {
    this.loading = true;
    this.cdr.markForCheck();
    this.payrollService.listStructures().subscribe({ next: (res) => { this.structures = res?.data || []; } });
    this.payrollService.listEmployeeSalaries().subscribe({
      next: (res) => {
        this.loading = false;
        this.employees = res?.data || [];
        this.cdr.markForCheck();
      },
      error: (err) => {
        this.loading = false;
        this.messageService.add({ severity: 'error', summary: 'Error', detail: err?.error?.message || 'Failed to load employee salaries.' });
        this.cdr.markForCheck();
      },
    });
  }

  get departments(): string[] {
    return Array.from(new Set(this.employees.map((e) => e.department).filter(Boolean))).sort();
  }

  get filteredEmployees(): EmployeeSalaryRow[] {
    const q = this.search.trim().toLowerCase();
    return this.employees.filter((e) => {
      if (this.departmentFilter !== 'ALL' && e.department !== this.departmentFilter) return false;
      if (this.statusFilter !== 'ALL' && e.salary_status !== this.statusFilter) return false;
      if (!q) return true;
      return `${e.full_name} ${e.employee_code} ${e.department} ${e.designation}`.toLowerCase().includes(q);
    });
  }

  openAssignModal(emp: EmployeeSalaryRow): void {
    this.selectedEmployee = emp;
    this.previewBreakup = null;
    const defaultStructId = emp.structure_id || this.structures[0]?.id || null;
    const annual = emp.annual_ctc > 0 ? emp.annual_ctc : (emp.legacy_base_salary > 0 ? emp.legacy_base_salary * 12 : 600000);
    this.assignForm.reset({
      structure_id: defaultStructId,
      annual_ctc: annual,
      effective_from: new Date().toISOString().split('T')[0],
      revision_type: emp.assignment_id ? 'INCREMENT' : 'INITIAL',
      tax_regime: emp.tax_regime || 'NEW',
      pf_opted: emp.pf_opted,
      esi_applicable: emp.esi_applicable,
      pt_applicable: emp.pt_applicable,
      reason: emp.assignment_id ? 'Annual salary revision' : 'Initial salary structure assignment',
    });
    this.showAssignModal = true;
    this.cdr.markForCheck();
    this.previewSalary();
  }

  previewSalary(): void {
    const v = this.assignForm.value;
    if (!v.annual_ctc || Number(v.annual_ctc) <= 0) return;
    this.previewing = true;
    this.cdr.markForCheck();
    this.payrollService.previewSalaryBreakup({
      annual_ctc: Number(v.annual_ctc),
      structure_id: v.structure_id,
      tax_regime: v.tax_regime,
      pf_opted: v.pf_opted,
      esi_applicable: v.esi_applicable,
      pt_applicable: v.pt_applicable,
    }).subscribe({
      next: (res) => {
        this.previewing = false;
        this.previewBreakup = res?.data || null;
        this.cdr.markForCheck();
      },
      error: () => {
        this.previewing = false;
        this.cdr.markForCheck();
      },
    });
  }

  submitAssign(): void {
    if (!this.selectedEmployee || this.assignForm.invalid) {
      this.assignForm.markAllAsTouched();
      return;
    }
    this.savingAssign = true;
    this.cdr.markForCheck();
    this.payrollService.assignEmployeeSalary(this.selectedEmployee.employee_id, this.assignForm.value).subscribe({
      next: (res) => {
        this.savingAssign = false;
        if (res?.success) {
          this.showAssignModal = false;
          this.messageService.add({ severity: 'success', summary: 'Salary Saved', detail: res.message || 'Employee salary updated.' });
          this.loadAll();
        }
        this.cdr.markForCheck();
      },
      error: (err) => {
        this.savingAssign = false;
        this.messageService.add({ severity: 'error', summary: 'Error', detail: err?.error?.message || 'Could not assign salary.' });
        this.cdr.markForCheck();
      },
    });
  }

  openHoldModal(emp: EmployeeSalaryRow, action: 'HOLD' | 'RELEASE'): void {
    this.selectedEmployee = emp;
    this.holdAction = action;
    this.holdReason = '';
    this.showHoldModal = true;
    this.cdr.markForCheck();
  }

  submitHoldRelease(): void {
    if (!this.selectedEmployee) return;
    if (this.holdAction === 'HOLD' && !this.holdReason.trim()) {
      this.messageService.add({ severity: 'warn', summary: 'Required', detail: 'Please provide a reason for holding salary.' });
      return;
    }
    this.savingHold = true;
    this.cdr.markForCheck();
    this.payrollService.holdOrReleaseEmployeeSalary(this.selectedEmployee.employee_id, this.holdAction, this.holdReason).subscribe({
      next: (res) => {
        this.savingHold = false;
        this.showHoldModal = false;
        this.messageService.add({ severity: 'success', summary: 'Updated', detail: res?.message || 'Status updated.' });
        this.loadAll();
        this.cdr.markForCheck();
      },
      error: (err) => {
        this.savingHold = false;
        this.messageService.add({ severity: 'error', summary: 'Error', detail: err?.error?.message || 'Action failed.' });
        this.cdr.markForCheck();
      },
    });
  }

  openProfileDrawer(emp: EmployeeSalaryRow): void {
    this.selectedEmployee = emp;
    this.profileHistory = [];
    this.showProfileDrawer = true;
    this.loadingProfile = true;
    this.cdr.markForCheck();
    this.payrollService.getEmployeeSalaryProfile(emp.employee_id).subscribe({
      next: (res) => {
        this.loadingProfile = false;
        this.profileHistory = res?.data?.history || [];
        if (res?.data?.profile) this.selectedEmployee = res.data.profile;
        this.cdr.markForCheck();
      },
      error: () => {
        this.loadingProfile = false;
        this.cdr.markForCheck();
      },
    });
  }

  statusClass(st: string): string {
    if (st === 'ACTIVE') return 'bg-emerald-100 text-emerald-700';
    if (st === 'ON_HOLD') return 'bg-rose-100 text-rose-700';
    return 'bg-amber-100 text-amber-700';
  }
}
