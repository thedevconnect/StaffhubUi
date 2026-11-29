import { Component, DestroyRef, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';
import { CardModule } from 'primeng/card';
import { TableModule } from 'primeng/table';
import { ButtonModule } from 'primeng/button';
import { InputTextModule } from 'primeng/inputtext';
import { DialogModule } from 'primeng/dialog';
import { ToastModule } from 'primeng/toast';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { DrawerModule } from 'primeng/drawer';
import { TooltipModule } from 'primeng/tooltip';
import { SelectModule } from 'primeng/select';
import { TextareaModule } from 'primeng/textarea';
import { FormBuilder, FormGroup, ReactiveFormsModule, Validators, FormsModule } from '@angular/forms';
import { ConfirmationService, MessageService } from 'primeng/api';
import { TableTemplate, TableColumn } from '../../../../../shared/ui/table-template/table-template';
import { BreadcrumbModule } from 'primeng/breadcrumb';
import { DatePickerModule } from 'primeng/datepicker';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import {
  CreateEmployeeRequest,
  Employee,
  UpdateEmployeeRequest
} from '../../../../../shared/services/models/employee.model';
import { EmployeeManagementService } from '../../../../../shared/services/employee-management.service';
import { AuthService } from '../../../../../shared/services/services/auth.service';
import { EmployeeOnboardingService } from '../../../../../shared/services/employee-onboarding.service';

@Component({
  selector: 'app-employee-management',
  standalone: true,
  imports: [
    CommonModule,
    RouterModule,
    CardModule,
    TableModule,
    ButtonModule,
    InputTextModule,
    DialogModule,
    DatePickerModule,
    ToastModule,
    ConfirmDialogModule,
    DrawerModule,
    TooltipModule,
    SelectModule,
    TextareaModule,
    ReactiveFormsModule,
    FormsModule,
    TableTemplate,
    BreadcrumbModule
  ],
  providers: [MessageService, ConfirmationService],
  templateUrl: './employee-management.html',
  styleUrl: './employee-management.scss',
})
export class EmployeeManagement implements OnInit {
  private readonly destroyRef = inject(DestroyRef);

  breadcrumbItems: any[] = [
    { label: 'HR Administration', icon: 'pi pi-home', routerLink: '/hradmin' },
    { label: 'Employee Management', icon: 'pi pi-users', routerLink: '/hradmin/employee-management' },
  ];

  employees: Employee[] = [];
  loading = signal(false);
  columns: TableColumn[] = [
    { key: 'actions', header: 'Actions', isVisible: true },
    { key: 'emp_id', header: 'Employee ID', isVisible: true, isSortable: true },
    { key: 'full_name', header: 'Full Name', isVisible: true, isSortable: true },
    { key: 'username', header: 'Username', isVisible: true, isSortable: true },
    { key: 'email', header: 'Email', isVisible: true, isSortable: true },

    { key: 'mobile', header: 'Mobile', isVisible: true, isSortable: true },
    { key: 'designation', header: 'Designation', isVisible: true, isSortable: true },
    { key: 'department', header: 'Department', isVisible: true, isSortable: true },
    { key: 'reportingManagerName', header: 'Reporting Manager', isVisible: true, isSortable: true },
    { key: 'joiningDate', header: 'Joining Date', isVisible: true, isSortable: true, format: 'date' },
    { key: 'employmentType', header: 'Employment Type', isVisible: true, isSortable: true },
    { key: 'workLocation', header: 'Work Location', isVisible: true, isSortable: true },

    { key: 'role', header: 'Role', isVisible: true, isSortable: true },
    { key: 'status', header: 'Status', isVisible: true, isSortable: true, format: 'status' },
    { key: 'created_at', header: 'Created At', isVisible: true, isSortable: true, format: 'date' },
  ];

  rowActions = [
    { label: 'View', icon: 'pi pi-eye', id: 'view' },
    { label: 'Update', icon: 'pi pi-pencil', id: 'update' },
    { label: 'Change Reporting Manager', icon: 'pi pi-sitemap', id: 'change-manager' },
    { label: 'Delete', icon: 'pi pi-trash', id: 'delete' },
    { label: 'Onboarding', icon: 'pi pi-user-check', id: 'onboarding' }
  ];

  designationOptions = [
    { label: 'Software Engineer', value: 'Software-Engineer' },
    { label: 'Junior Software Engineer', value: 'Junior-Software-Engineer' },
    { label: 'Senior Software Engineer', value: 'Senior-Software-Engineer' },
    { label: 'Team Lead', value: 'Team-Lead' },
    { label: 'Solution Architect', value: 'Solution-Architect' },
    { label: 'QA Engineer', value: 'QA-Engineer' },
    { label: 'HR Executive', value: 'HR-Executive' },
    { label: 'Manager', value: 'Manager' },
    { label: 'Other', value: 'Other' },

  ];

  employmentTypeOptions = [
    { label: 'Full Time', value: 'FULL_TIME' },
    { label: 'Part Time', value: 'PART_TIME' },
    { label: 'Contract', value: 'CONTRACT' },
    { label: 'Intern', value: 'INTERN' },
    { label: 'Consultant', value: 'CONSULTANT' },
    { label: 'Other', value: 'Other' },



  ];

  workLocationOptions = [
    { label: 'Office', value: 'OFFICE' },
    { label: 'Remote', value: 'REMOTE' },
    { label: 'Hybrid', value: 'HYBRID' },
    { label: 'On Site', value: 'ON_SITE' },
    { label: 'Other', value: 'Other' },

  ];

  departmentOptions = [
    { label: 'IT-Development', value: 'IT-Development' },
    { label: 'HR', value: 'HR' },
    { label: 'Business Development', value: 'Business-Development' },
    { label: 'Finance', value: 'Finance' },
    { label: 'Sales', value: 'Sales' },
    { label: 'Marketing', value: 'Marketing' },
    { label: 'Operations', value: 'Operations' },
    { label: 'Other', value: 'Other' },
  ];

  genderOptions = [
    { label: 'Male', value: 'MALE' },
    { label: 'Female', value: 'FEMALE' },
    { label: 'Other', value: 'OTHER' }
  ];

  showDrawer = false;
  isViewMode = false;
  isEditMode = false;
  selectedEmployee: Employee | null = null;
  employeeForm: FormGroup;

  isDrawerFullScreen = false;

  toggleDrawerFullScreen(): void {
    this.isDrawerFullScreen = !this.isDrawerFullScreen;
  }

  // Onboarding Properties
  showOnboardingDialog = false;
  onboardingDetails: any = null;
  onboardingEmployee: Employee | null = null;

  showRejectDialog = false;
  rejectRemarks = '';
  onboardingService = inject(EmployeeOnboardingService);

  // Change Reporting Manager Dialog
  showChangeManagerDialog = false;
  managerTargetEmployee: Employee | null = null;
  selectedNewManagerId: number | null = null;

  get reportingManagerOptions(): Array<{ label: string; value: number; name: string }> {
    const excludeId = this.isEditMode && this.selectedEmployee
      ? Number(this.selectedEmployee.id)
      : (this.showChangeManagerDialog && this.managerTargetEmployee ? Number(this.managerTargetEmployee.id) : null);

    return (this.employees || [])
      .filter(emp => Number(emp.id) !== excludeId && String(emp.status || 'ACTIVE').toUpperCase() !== 'INACTIVE')
      .map(emp => {
        const name = emp.fullName || emp.full_name || 'Employee';
        const code = emp.employeeCode || emp.emp_id || '';
        const desig = emp.designation ? ` • ${emp.designation}` : '';
        return {
          label: `${name}${code ? ` (${code}${desig})` : ''}`,
          value: Number(emp.id),
          name
        };
      });
  }

  constructor(
    private readonly fb: FormBuilder,
    private readonly employeeService: EmployeeManagementService,
    private readonly messageService: MessageService,
    private readonly authService: AuthService,
    private readonly confirmationService: ConfirmationService
  ) {
    this.employeeForm = this.fb.group({
      fullName: ['', [Validators.required]],
      officialEmail: ['', [Validators.required, Validators.email]],
      mobileNumber: ['', [Validators.required, Validators.pattern(/^[0-9]{10}$/)]],
      designation: ['', [Validators.required]],
      department: ['', [Validators.required]],
      reportingManagerId: [null],
      reportingManager: [''],
      joiningDate: [null, [Validators.required]],
      dob: [null, [Validators.required]],
      gender: [null],
      employmentType: ['', [Validators.required]],
      workLocation: ['OFFICE', [Validators.required]],
    });
  }

  ngOnInit(): void {
    this.loadAllData();
  }

  get f() {
    return this.employeeForm.controls;
  }

  openAddDrawer(): void {
    this.isViewMode = false;
    this.showDrawer = true;
    this.isEditMode = false;
    this.selectedEmployee = null;
    this.employeeForm.reset({ workLocation: 'OFFICE' });
    this.employeeForm.get('dob')?.setValidators([Validators.required]);
    this.employeeForm.get('dob')?.updateValueAndValidity();
    this.employeeForm.enable();
  }

  closeDrawer(): void {
    this.showDrawer = false;
    this.selectedEmployee = null;
  }

  onEmailInput(event: Event): void {
    const inputElement = event.target as HTMLInputElement;
    let value = inputElement.value;

    if (value.endsWith('@')) {
      value = value + 'gmail.com';
      const emailControl = this.employeeForm.get('officialEmail');
      if (emailControl) {
        emailControl.setValue(value);
      }
    }
  }

  saveEmployee(): void {
    if (this.employeeForm.invalid) {
      this.employeeForm.markAllAsTouched();
      this.messageService.add({
        severity: 'error',
        summary: 'Validation Error',
        detail: 'Please fill all required fields correctly.'
      });
      return;
    }

    const payload = this.getPayloadFromForm();
    this.loading.set(true);

    if (this.isEditMode && this.selectedEmployee?.id !== undefined && this.selectedEmployee?.id !== null) {
      const updatePayload: UpdateEmployeeRequest = {
        ...payload,
        role: this.selectedEmployee.role || 'ESS',
        status: this.selectedEmployee.status || 'ACTIVE'
      };

      this.employeeService
        .updateEmployee(this.selectedEmployee.id, updatePayload)
        .pipe(takeUntilDestroyed(this.destroyRef))
        .subscribe({
          next: () => {
            this.messageService.add({
              severity: 'success',
              summary: 'Success',
              detail: 'Employee updated successfully.'
            });
            this.showDrawer = false;
            this.loadAllData();
          },
          error: (err) => {
            this.loading.set(false);
            this.messageService.add({
              severity: 'error',
              summary: 'Error',
              detail: this.getApiErrorMessage(err, 'Failed to update employee.')
            });
          }
        });
      return;
    }

    this.employeeService
      .createEmployee(payload as CreateEmployeeRequest)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (createdEmployee) => {
          this.messageService.add({
            severity: 'success',
            summary: 'Success',
            detail: createdEmployee?.employeeCode
              ? `Employee created successfully. Employee Code: ${createdEmployee.employeeCode}`
              : 'Employee created successfully.'
          });
          this.showDrawer = false;
          this.loadAllData();
        },
        error: (err) => {
          this.loading.set(false);
          this.messageService.add({
            severity: 'error',
            summary: 'Error',
            detail: this.getApiErrorMessage(err, 'Failed to create employee.')
          });
        }
      });
  }

  handleRowAction(event: { actionId: string; row: Employee }): void {
    if (event.actionId === 'view') {
      this.openViewDrawer(event.row);
      return;
    }

    if (event.actionId === 'edit' || event.actionId === 'update') {
      this.openEditDrawer(event.row);
      return;
    }

    if (event.actionId === 'change-manager') {
      this.openChangeManagerDialog(event.row);
      return;
    }

    if (event.actionId === 'delete') {
      this.confirmDeleteEmployee(event.row);
      return;
    }

    if (event.actionId === 'onboarding') {
      this.openOnboardingDialog(event.row);
    }
  }

  private confirmDeleteEmployee(employee: Employee): void {
    this.confirmationService.confirm({
      message: `Are you sure you want to delete "${employee.fullName}"?`,
      header: 'Delete Employee',
      icon: 'pi pi-exclamation-triangle',
      rejectButtonProps: {
        label: 'Cancel',
        severity: 'secondary',
        outlined: true
      },
      acceptButtonProps: {
        label: 'Delete',
        severity: 'danger'
      },
      accept: () => this.deleteEmployee(employee)
    });
  }

  private deleteEmployee(employee: Employee): void {
    if (employee?.id === undefined || employee?.id === null || employee?.id === '') {
      this.messageService.add({
        severity: 'error',
        summary: 'Error',
        detail: 'Unable to delete employee. Invalid employee id.'
      });
      return;
    }

    this.loading.set(true);
    this.employeeService
      .deleteEmployee(employee.id)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          this.messageService.add({
            severity: 'success',
            summary: 'Success',
            detail: 'Employee deleted successfully.'
          });
          this.loadAllData();
        },
        error: (err) => {
          this.loading.set(false);
          this.messageService.add({
            severity: 'error',
            summary: 'Error',
            detail: this.getApiErrorMessage(err, 'Failed to delete employee.')
          });
        }
      });
  }



  loadAllData(): void {
    this.loading.set(true);
    this.employeeService
      .getEmployees()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (employees) => {
          this.employees = (employees ?? []).filter(e =>
            e.emp_id !== 'sam_101' &&
            e.employeeCode !== 'sam_101' &&
            e.fullName?.toLowerCase() !== 'sam super admin' &&
            e.officialEmail?.toLowerCase() !== 'superadmin@gmail.com'
          );
          this.loading.set(false);
        },
        error: (err) => {
          this.loading.set(false);
          this.employees = [];
          this.messageService.add({
            severity: 'error',
            summary: 'Error',
            detail: this.getApiErrorMessage(err, 'Failed to load employees.')
          });
        }
      });
  }

  private openEditDrawer(employee: Employee): void {
    this.showDrawer = true;
    this.isViewMode = false;
    this.isEditMode = true;
    this.selectedEmployee = employee;
    this.patchForm(employee);
    this.employeeForm.enable();
  }

  private openViewDrawer(employee: Employee): void {
    this.showDrawer = true;
    this.isViewMode = true;
    this.isEditMode = false;
    this.selectedEmployee = employee;
    this.patchForm(employee);
    this.employeeForm.disable();
  }

  private patchForm(employee: Employee): void {
    const dobVal = (employee as any).dob || (employee as any).dateOfBirth;
    const rawMgrId = employee.reportingManagerId ?? employee.reporting_manager_id ?? null;
    const rawMgrName = employee.reportingManagerName || employee.reporting_manager_name || employee.reportingManager || '';
    const resolvedMgrId = rawMgrId
      ? Number(rawMgrId)
      : this.resolveReportingManagerId(rawMgrName);

    this.employeeForm.patchValue({
      fullName: employee.fullName,
      officialEmail: employee.officialEmail,
      mobileNumber: employee.mobileNumber,
      designation: employee.designation,
      department: employee.department,
      reportingManagerId: resolvedMgrId,
      reportingManager: rawMgrName,
      joiningDate: employee.joiningDate ? new Date(employee.joiningDate) : null,
      dob: dobVal ? new Date(dobVal) : null,
      gender: employee.gender ? String(employee.gender).toUpperCase() : null,
      employmentType: employee.employmentType,
      workLocation: employee.workLocation,
    });
  }

  private getPayloadFromForm(): CreateEmployeeRequest {
    const formValue = this.employeeForm.getRawValue();
    const selectedMgrId = formValue.reportingManagerId ? Number(formValue.reportingManagerId) : null;
    const matchedMgr = selectedMgrId
      ? this.employees.find(emp => Number(emp.id) === selectedMgrId)
      : null;
    const reportingManagerName = matchedMgr
      ? String(matchedMgr.fullName || matchedMgr.full_name || '').trim()
      : String(formValue.reportingManager || '').trim();
    const reportingManagerId = selectedMgrId ?? this.resolveReportingManagerId(reportingManagerName);

    return {
      fullName: String(formValue.fullName || '').trim(),
      officialEmail: String(formValue.officialEmail || '').trim(),
      mobileNumber: String(formValue.mobileNumber || '').trim(),
      designation: this.normalizeApiText(formValue.designation),
      department: String(formValue.department || '').trim(),
      reportingManager: reportingManagerName,
      reportingManagerName: reportingManagerName,
      reporting_manager_name: reportingManagerName,
      reportingManagerId: reportingManagerId,
      reporting_manager_id: reportingManagerId,
      joiningDate: this.toApiDate(formValue.joiningDate),
      dob: this.toApiDate(formValue.dob),
      gender: formValue.gender || null,
      employmentType: this.normalizeEmploymentType(formValue.employmentType),
      workLocation: String(formValue.workLocation || 'OFFICE').trim().toUpperCase(),
      companyId: this.getCompanyIdFromSession(),
      company_id: this.getCompanyIdFromSession(),
    } as any;
  }

  openChangeManagerDialog(employee: Employee): void {
    this.managerTargetEmployee = employee;
    const rawMgrId = employee.reportingManagerId ?? employee.reporting_manager_id ?? null;
    const rawMgrName = employee.reportingManagerName || employee.reporting_manager_name || employee.reportingManager || '';
    this.selectedNewManagerId = rawMgrId ? Number(rawMgrId) : this.resolveReportingManagerId(rawMgrName);
    this.showChangeManagerDialog = true;
  }

  saveReportingManagerChange(): void {
    if (!this.managerTargetEmployee) return;
    const selectedMgr = this.selectedNewManagerId
      ? this.employees.find(e => Number(e.id) === Number(this.selectedNewManagerId))
      : null;
    const managerName = selectedMgr ? (selectedMgr.fullName || selectedMgr.full_name || '') : null;

    this.loading.set(true);
    this.employeeService
      .updateReportingManager(this.managerTargetEmployee.id, {
        reportingManagerId: this.selectedNewManagerId ? Number(this.selectedNewManagerId) : null,
        reportingManagerName: managerName
      })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          this.showChangeManagerDialog = false;
          this.managerTargetEmployee = null;
          this.messageService.add({
            severity: 'success',
            summary: 'Updated',
            detail: managerName
              ? `Reporting Manager updated to ${managerName}.`
              : 'Reporting Manager cleared.'
          });
          this.loadAllData();
        },
        error: (err) => {
          this.loading.set(false);
          this.messageService.add({
            severity: 'error',
            summary: 'Error',
            detail: this.getApiErrorMessage(err, 'Failed to change reporting manager.')
          });
        }
      });
  }

  private getCompanyIdFromSession(): number | undefined {
    const fromUser = (this.authService.user?.() as any)?.companyId;
    if (Number.isFinite(Number(fromUser)) && Number(fromUser) > 0) {
      return Number(fromUser);
    }

    const token = localStorage.getItem('userToken') || sessionStorage.getItem('userToken') || '';
    const decoded = this.authService.decodeToken(token);
    const fromToken = decoded?.companyId;

    if (Number.isFinite(Number(fromToken)) && Number(fromToken) > 0) {
      return Number(fromToken);
    }

    return undefined;
  }

  private normalizeApiText(value: unknown): string {
    return String(value || '')
      .replace(/[-_]+/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }

  private normalizeEmploymentType(value: unknown): string {
    return String(value || 'FULL_TIME')
      .trim()
      .toUpperCase()
      .replace(/[\s-]+/g, '_');
  }

  private resolveReportingManagerId(reportingManagerName: string): number | null {
    const normalizedInput = reportingManagerName.trim().toLowerCase();
    if (!normalizedInput) {
      return null;
    }

    const matchedEmployee = this.employees.find((employee) =>
      String(employee.fullName || '').trim().toLowerCase() === normalizedInput
    );

    if (!matchedEmployee) {
      return null;
    }

    const numericId = Number(matchedEmployee.id);
    return Number.isFinite(numericId) && numericId > 0 ? numericId : null;
  }

  private getApiErrorMessage(err: any, fallback: string): string {
    const source = err?.error;
    const rawError = source?.error;

    if (typeof source === 'string') {
      return source;
    }

    if (Array.isArray(source?.errors) && source.errors.length > 0) {
      return source.errors.map((item: any) => item?.message || item).join(', ');
    }

    if (Array.isArray(source?.message)) {
      return source.message.join(', ');
    }

    return source?.message || fallback;
  }



  private toApiDate(value: unknown): string {
    if (!value) {
      return '';
    }

    const date = value instanceof Date ? value : new Date(String(value));
    if (Number.isNaN(date.getTime())) {
      return '';
    }

    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  }

  openOnboardingDialog(employee: Employee): void {
    this.onboardingEmployee = employee;
    const empId = employee.employeeId || employee.id;

    this.loading.set(true);
    this.onboardingService.getOnboardingByEmployeeId(empId).subscribe({
      next: (res: any) => {
        this.loading.set(false);
        if (res && res.data) {
          this.onboardingDetails = res.data;
          this.showOnboardingDialog = true;
        } else {
          this.messageService.add({
            severity: 'info',
            summary: 'Not Started',
            detail: 'Employee has not submitted onboarding details yet.'
          });
        }
      },
      error: (err) => {
        this.loading.set(false);
        this.messageService.add({
          severity: 'info',
          summary: 'Not Started',
          detail: 'Employee has not submitted onboarding details yet.'
        });
      }
    });
  }

  approveOnboarding(): void {
    if (!this.onboardingEmployee) return;
    const empId = this.onboardingEmployee.employeeId || this.onboardingEmployee.id;

    this.loading.set(true);
    this.onboardingService.updateOnboarding(empId, { verification_status: 'APPROVED' }).subscribe({
      next: () => {
        this.messageService.add({
          severity: 'success',
          summary: 'Approved',
          detail: 'Onboarding approved successfully.'
        });
        this.showOnboardingDialog = false;
        this.loadAllData();
      },
      error: (err) => {
        this.loading.set(false);
        this.messageService.add({
          severity: 'error',
          summary: 'Error',
          detail: err.error?.message || 'Failed to approve onboarding.'
        });
      }
    });
  }

  openRejectDialog(): void {
    this.rejectRemarks = '';
    this.showRejectDialog = true;
  }

  confirmReject(): void {
    if (!this.onboardingEmployee || !this.rejectRemarks.trim()) return;
    const empId = this.onboardingEmployee.employeeId || this.onboardingEmployee.id;

    this.loading.set(true);
    this.onboardingService.updateOnboarding(empId, {
      verification_status: 'REJECTED',
      remarks: this.rejectRemarks.trim()
    }).subscribe({
      next: () => {
        this.messageService.add({
          severity: 'success',
          summary: 'Rejected',
          detail: 'Onboarding rejected.'
        });
        this.showRejectDialog = false;
        this.showOnboardingDialog = false;
        this.loadAllData();
      },
      error: (err) => {
        this.loading.set(false);
        this.messageService.add({
          severity: 'error',
          summary: 'Error',
          detail: err.error?.message || 'Failed to reject onboarding.'
        });
      }
    });
  }


  onRefresh(): void {
    this.loadAllData();
  }
}
