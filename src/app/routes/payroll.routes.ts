import { Routes } from '@angular/router';

export const payrollRoutes: Routes = [
  {
    path: '',
    redirectTo: 'payroll-dashboard',
    pathMatch: 'full',
  },
  {
    path: 'payroll-dashboard',
    title: 'Payroll Dashboard',
    loadComponent: () => import('../dashboard/payroll-dashboard/payroll-dashboard').then((m) => m.PayrollDashboard),
  },
  {
    path: 'payroll-settings',
    title: 'Payroll Settings',
    loadComponent: () => import('../payroll/payroll-settings/payroll-settings').then((m) => m.PayrollSettingsComponent),
  },
  {
    path: 'salary-components',
    title: 'Salary Components',
    loadComponent: () => import('../payroll/salary-components/salary-components').then((m) => m.SalaryComponentsComponent),
  },
  {
    path: 'salary-structures',
    title: 'Salary Structures',
    loadComponent: () => import('../payroll/salary-structures/salary-structures').then((m) => m.SalaryStructuresComponent),
  },
  {
    path: 'employee-salaries',
    title: 'Employee Salaries',
    loadComponent: () => import('../payroll/employee-salaries/employee-salaries').then((m) => m.EmployeeSalariesComponent),
  },
  {
    path: 'payroll-processing',
    title: 'Payroll Processing',
    loadComponent: () => import('../payroll/payroll-processing/payroll-processing').then((m) => m.PayrollProcessingComponent),
  },
  {
    path: 'payroll-review',
    title: 'Payroll Review',
    loadComponent: () => import('../payroll/payroll-review/payroll-review').then((m) => m.PayrollReviewComponent),
  },
  {
    path: 'payroll-approvals',
    title: 'Payroll Approvals',
    loadComponent: () => import('../payroll/payroll-approvals/payroll-approvals').then((m) => m.PayrollApprovalsComponent),
  },
  {
    path: 'payslips',
    title: 'Payslips',
    loadComponent: () => import('../payroll/payslips/payslips').then((m) => m.PayslipsComponent),
  },
  {
    path: 'payroll-adjustments',
    title: 'Payroll Adjustments',
    loadComponent: () => import('../payroll/payroll-adjustments/payroll-adjustments').then((m) => m.PayrollAdjustmentsComponent),
  },
  {
    path: 'payroll-reports',
    title: 'Payroll Reports',
    loadComponent: () => import('../payroll/payroll-reports/payroll-reports').then((m) => m.PayrollReportsComponent),
  },
  {
    path: 'payroll-history',
    title: 'Payroll History',
    loadComponent: () => import('../payroll/payroll-history/payroll-history').then((m) => m.PayrollHistoryComponent),
  },

  // Preserved legacy StaffHub payroll routes
  {
    path: 'employee-salary-preparation',
    title: 'Master Salary Preparation',
    loadComponent: () => import('../payroll/employee-salary-preparation/employee-salary-preparation').then((m) => m.EmployeeSalaryPreparation),
  },
  {
    path: 'monthly-salary-components',
    title: 'Monthly Salary Components',
    loadComponent: () => import('../payroll/monthly-salary-components/monthly-salary-components').then((m) => m.MonthlySalaryComponents),
  },
  {
    path: 'yearly-salary-components',
    title: 'Yearly Salary Components',
    loadComponent: () => import('../payroll/yearly-salary-components/yearly-salary-components').then((m) => m.YearlySalary),
  },
  {
    path: 'employee-expense-statement',
    title: 'Employee Expense Statement',
    loadComponent: () => import('../reports/employee-expense-statement/employee-expense-statement').then((m) => m.EmployeeExpenseStatement),
  },
];
