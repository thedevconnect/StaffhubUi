import { ChangeDetectionStrategy, ChangeDetectorRef, Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormArray, FormBuilder, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms';
import { BreadcrumbModule } from 'primeng/breadcrumb';
import { ButtonModule } from 'primeng/button';
import { DialogModule } from 'primeng/dialog';
import { TableModule } from 'primeng/table';
import { ToastModule } from 'primeng/toast';
import { MessageService } from 'primeng/api';
import { PayrollService } from '../../shared/services/payroll.service';
import { PayrollComponentItem, SalaryBreakupPreview, SalaryStructure } from '../../shared/models/payroll.model';

@Component({
  selector: 'app-salary-structures',
  standalone: true,
  imports: [CommonModule, FormsModule, ReactiveFormsModule, BreadcrumbModule, ButtonModule, DialogModule, TableModule, ToastModule],
  providers: [MessageService],
  templateUrl: './salary-structures.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SalaryStructuresComponent implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly payrollService = inject(PayrollService);
  private readonly messageService = inject(MessageService);
  private readonly cdr = inject(ChangeDetectorRef);

  breadcrumbItems = [
    { label: 'Payroll', icon: 'pi pi-money-bill', routerLink: '/payroll/payroll-dashboard' },
    { label: 'Salary Structures' },
  ];

  structures: SalaryStructure[] = [];
  allComponents: PayrollComponentItem[] = [];
  loading = false;
  saving = false;
  previewLoading = false;
  search = '';

  showBuilder = false;
  editingId: number | null = null;
  previewAnnualCtc = 600000;
  breakupPreview: SalaryBreakupPreview | null = null;

  structureForm = this.fb.group({
    structure_code: ['', Validators.required],
    name: ['', Validators.required],
    description: [''],
    country_code: ['IN', Validators.required],
    state_code: ['MH'],
    effective_from: [new Date().toISOString().split('T')[0], Validators.required],
    is_default: [false],
    is_active: [true],
    components: this.fb.array([]),
  });

  get componentsArray(): FormArray {
    return this.structureForm.get('components') as FormArray;
  }

  ngOnInit(): void {
    this.loadData();
  }

  loadData(): void {
    this.loading = true;
    this.cdr.markForCheck();
    this.payrollService.listComponents().subscribe({
      next: (cRes) => {
        this.allComponents = cRes?.data || [];
        this.payrollService.listStructures().subscribe({
          next: (sRes) => {
            this.loading = false;
            this.structures = sRes?.data || [];
            this.cdr.markForCheck();
          },
          error: (err) => {
            this.loading = false;
            this.messageService.add({ severity: 'error', summary: 'Error', detail: err?.error?.message || 'Failed to load salary structures.' });
            this.cdr.markForCheck();
          },
        });
      },
      error: () => {
        this.loading = false;
        this.cdr.markForCheck();
      },
    });
  }

  get filteredStructures(): SalaryStructure[] {
    const q = this.search.trim().toLowerCase();
    if (!q) return this.structures;
    return this.structures.filter((s) => `${s.structure_code} ${s.name} ${s.country_code}`.toLowerCase().includes(q));
  }

  openBuilder(struct?: SalaryStructure): void {
    this.componentsArray.clear();
    this.breakupPreview = null;

    if (struct) {
      this.editingId = struct.id;
      this.structureForm.patchValue({
        structure_code: struct.structure_code,
        name: struct.name,
        description: struct.description || '',
        country_code: struct.country_code,
        state_code: struct.state_code || '',
        effective_from: String(struct.effective_from || '').slice(0, 10),
        is_default: Boolean(Number(struct.is_default)),
        is_active: Boolean(Number(struct.is_active)),
      });
      for (const comp of struct.components || []) {
        this.addComponentRow(comp);
      }
    } else {
      this.editingId = null;
      this.structureForm.reset({
        structure_code: '',
        name: '',
        description: '',
        country_code: 'IN',
        state_code: 'MH',
        effective_from: new Date().toISOString().split('T')[0],
        is_default: false,
        is_active: true,
      });
      const starters = this.allComponents.filter((c) => ['BASIC', 'HRA', 'SPECIAL_ALLOWANCE', 'PF_EMPLOYEE', 'PT', 'EMPLOYER_PF'].includes(c.code));
      (starters.length ? starters : this.allComponents.slice(0, 3)).forEach((c) =>
        this.addComponentRow({
          component_id: c.id,
          calculation_type: c.calculation_type,
          value: c.default_value,
          formula_expression: c.formula_expression || '',
          is_taxable: Boolean(Number(c.is_taxable)),
          is_prorated: Boolean(Number(c.is_prorated)),
          display_order: c.display_order,
        })
      );
    }
    this.showBuilder = true;
    this.cdr.markForCheck();
    this.runBreakupPreview();
  }

  addComponentRow(initial?: any): void {
    const defaultComp = this.allComponents[0];
    this.componentsArray.push(
      this.fb.group({
        component_id: [initial?.component_id || defaultComp?.id || null, Validators.required],
        calculation_type: [initial?.calculation_type || defaultComp?.calculation_type || 'FIXED', Validators.required],
        value: [Number(initial?.value ?? defaultComp?.default_value ?? 0)],
        formula_expression: [initial?.formula_expression || ''],
        is_taxable: [initial?.is_taxable !== undefined ? Boolean(Number(initial.is_taxable)) : true],
        is_prorated: [initial?.is_prorated !== undefined ? Boolean(Number(initial.is_prorated)) : true],
        display_order: [Number(initial?.display_order || (this.componentsArray.length + 1) * 10)],
      })
    );
  }

  removeComponentRow(index: number): void {
    this.componentsArray.removeAt(index);
  }

  onComponentSelected(index: number): void {
    const grp = this.componentsArray.at(index);
    const id = Number(grp.get('component_id')?.value);
    const master = this.allComponents.find((c) => Number(c.id) === id);
    if (master) {
      grp.patchValue({
        calculation_type: master.calculation_type,
        value: Number(master.default_value || 0),
        formula_expression: master.formula_expression || '',
        is_taxable: Boolean(Number(master.is_taxable)),
        is_prorated: Boolean(Number(master.is_prorated)),
        display_order: master.display_order,
      });
    }
  }

  runBreakupPreview(): void {
    if (this.componentsArray.length === 0 || this.previewAnnualCtc <= 0) return;
    this.previewLoading = true;
    this.cdr.markForCheck();
    this.payrollService
      .previewSalaryBreakup({
        annual_ctc: this.previewAnnualCtc,
        components: this.componentsArray.getRawValue(),
      })
      .subscribe({
        next: (res) => {
          this.previewLoading = false;
          this.breakupPreview = res?.data || null;
          this.cdr.markForCheck();
        },
        error: (err) => {
          this.previewLoading = false;
          this.messageService.add({ severity: 'warn', summary: 'Preview Error', detail: err?.error?.message || 'Could not preview breakup.' });
          this.cdr.markForCheck();
        },
      });
  }

  saveStructure(): void {
    if (this.structureForm.invalid || this.componentsArray.length === 0) {
      this.structureForm.markAllAsTouched();
      this.messageService.add({ severity: 'warn', summary: 'Validation', detail: 'Enter structure details and at least one salary component.' });
      return;
    }

    this.saving = true;
    this.cdr.markForCheck();
    const payload = this.structureForm.getRawValue();

    const obs = this.editingId
      ? this.payrollService.updateStructure(this.editingId, payload)
      : this.payrollService.createStructure(payload);

    obs.subscribe({
      next: (res) => {
        this.saving = false;
        if (res?.success) {
          this.showBuilder = false;
          this.messageService.add({ severity: 'success', summary: 'Saved', detail: res.message || 'Salary structure saved.' });
          this.loadData();
        }
        this.cdr.markForCheck();
      },
      error: (err) => {
        this.saving = false;
        this.messageService.add({ severity: 'error', summary: 'Error', detail: err?.error?.message || 'Failed to save salary structure.' });
        this.cdr.markForCheck();
      },
    });
  }
}
