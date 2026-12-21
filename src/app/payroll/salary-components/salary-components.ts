import { ChangeDetectionStrategy, ChangeDetectorRef, Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms';
import { BreadcrumbModule } from 'primeng/breadcrumb';
import { ButtonModule } from 'primeng/button';
import { DialogModule } from 'primeng/dialog';
import { TableModule } from 'primeng/table';
import { ToastModule } from 'primeng/toast';
import { MessageService } from 'primeng/api';
import { PayrollService } from '../../shared/services/payroll.service';
import { PayrollComponentItem } from '../../shared/models/payroll.model';

@Component({
  selector: 'app-salary-components',
  standalone: true,
  imports: [CommonModule, FormsModule, ReactiveFormsModule, BreadcrumbModule, ButtonModule, DialogModule, TableModule, ToastModule],
  providers: [MessageService],
  templateUrl: './salary-components.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SalaryComponentsComponent implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly payrollService = inject(PayrollService);
  private readonly messageService = inject(MessageService);
  private readonly cdr = inject(ChangeDetectorRef);

  breadcrumbItems = [
    { label: 'Payroll', icon: 'pi pi-money-bill', routerLink: '/payroll/payroll-dashboard' },
    { label: 'Salary Components' },
  ];

  components: PayrollComponentItem[] = [];
  loading = false;
  saving = false;
  search = '';
  categoryFilter = 'ALL';
  statusFilter = 'ALL';

  showModal = false;
  editingId: number | null = null;

  componentForm = this.fb.group({
    code: ['', [Validators.required, Validators.maxLength(40)]],
    name: ['', [Validators.required, Validators.maxLength(140)]],
    category: ['EARNING', Validators.required],
    component_group: ['OTHER', Validators.required],
    calculation_type: ['FIXED', Validators.required],
    default_value: [0, [Validators.required, Validators.min(0)]],
    formula_expression: [''],
    statutory_policy_code: [''],
    is_taxable: [true],
    is_prorated: [true],
    is_part_of_ctc: [true],
    is_part_of_gross: [true],
    is_statutory: [false],
    is_balancing_component: [false],
    display_order: [100],
    is_active: [true],
    description: [''],
  });

  ngOnInit(): void {
    this.loadComponents();
  }

  loadComponents(): void {
    this.loading = true;
    this.cdr.markForCheck();
    this.payrollService.listComponents().subscribe({
      next: (res) => {
        this.loading = false;
        this.components = res?.data || [];
        this.cdr.markForCheck();
      },
      error: (err) => {
        this.loading = false;
        this.messageService.add({ severity: 'error', summary: 'Error', detail: err?.error?.message || 'Failed to load salary components.' });
        this.cdr.markForCheck();
      },
    });
  }

  get filteredComponents(): PayrollComponentItem[] {
    const q = this.search.trim().toLowerCase();
    return this.components.filter((c) => {
      if (this.categoryFilter !== 'ALL' && c.category !== this.categoryFilter) return false;
      if (this.statusFilter === 'ACTIVE' && !Number(c.is_active)) return false;
      if (this.statusFilter === 'INACTIVE' && Number(c.is_active)) return false;
      if (!q) return true;
      return `${c.code} ${c.name} ${c.category} ${c.component_group} ${c.calculation_type}`.toLowerCase().includes(q);
    });
  }

  openModal(item?: PayrollComponentItem): void {
    if (item) {
      this.editingId = item.id;
      this.componentForm.patchValue({
        ...item,
        is_taxable: Boolean(Number(item.is_taxable)),
        is_prorated: Boolean(Number(item.is_prorated)),
        is_part_of_ctc: Boolean(Number(item.is_part_of_ctc)),
        is_part_of_gross: Boolean(Number(item.is_part_of_gross)),
        is_statutory: Boolean(Number(item.is_statutory)),
        is_balancing_component: Boolean(Number(item.is_balancing_component)),
        is_active: Boolean(Number(item.is_active)),
      } as any);
      this.componentForm.get('code')?.disable();
    } else {
      this.editingId = null;
      this.componentForm.get('code')?.enable();
      this.componentForm.reset({
        code: '',
        name: '',
        category: 'EARNING',
        component_group: 'OTHER',
        calculation_type: 'FIXED',
        default_value: 0,
        formula_expression: '',
        statutory_policy_code: '',
        is_taxable: true,
        is_prorated: true,
        is_part_of_ctc: true,
        is_part_of_gross: true,
        is_statutory: false,
        is_balancing_component: false,
        display_order: 100,
        is_active: true,
        description: '',
      });
    }
    this.showModal = true;
    this.cdr.markForCheck();
  }

  saveComponent(): void {
    if (this.componentForm.invalid) {
      this.componentForm.markAllAsTouched();
      return;
    }
    this.saving = true;
    this.cdr.markForCheck();
    const payload = this.componentForm.getRawValue() as any;

    const obs = this.editingId
      ? this.payrollService.updateComponent(this.editingId, payload)
      : this.payrollService.createComponent(payload);

    obs.subscribe({
      next: (res) => {
        this.saving = false;
        if (res?.success) {
          this.showModal = false;
          this.messageService.add({ severity: 'success', summary: 'Success', detail: res.message || 'Component saved.' });
          this.loadComponents();
        }
        this.cdr.markForCheck();
      },
      error: (err) => {
        this.saving = false;
        this.messageService.add({ severity: 'error', summary: 'Error', detail: err?.error?.message || 'Could not save component.' });
        this.cdr.markForCheck();
      },
    });
  }

  deleteComponent(item: PayrollComponentItem): void {
    this.payrollService.deleteComponent(item.id).subscribe({
      next: (res) => {
        this.messageService.add({ severity: 'success', summary: 'Updated', detail: res?.message || 'Component removed.' });
        this.loadComponents();
      },
      error: (err) => {
        this.messageService.add({ severity: 'error', summary: 'Error', detail: err?.error?.message || 'Delete failed.' });
      },
    });
  }

  categoryBadge(cat: string): string {
    if (cat === 'EARNING') return 'bg-emerald-100 text-emerald-700';
    if (cat === 'DEDUCTION') return 'bg-rose-100 text-rose-700';
    if (cat === 'EMPLOYER_CONTRIBUTION') return 'bg-violet-100 text-violet-700';
    return 'bg-blue-100 text-blue-700';
  }
}
