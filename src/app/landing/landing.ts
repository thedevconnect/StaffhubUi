import { Component, inject, CUSTOM_ELEMENTS_SCHEMA, OnInit, OnDestroy, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { ButtonModule } from 'primeng/button';
import { RippleModule } from 'primeng/ripple';
import { DialogModule } from 'primeng/dialog';
import { Router } from '@angular/router';

import { ThemeService, AccentColor, ThemeMode } from '../shared/services/theme.service';
import { environment } from '../../environments/environment';

export interface AndroidApkInfo {
  available: boolean;
  source?: string;
  platform: string;
  version: string;
  fileName: string;
  packageName: string;
  minAndroid: string;
  sizeBytes: number | null;
  sizeMB: number | null;
  updatedAt: string | null;
  downloadUrl: string | null;
  directUrl?: string | null;
  releaseNotes: string[];
}

@Component({
  selector: 'app-landing',
  standalone: true,
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  imports: [
    CommonModule,
    ButtonModule,
    RippleModule,
    DialogModule,
  ],
  templateUrl: './landing.html',
  styleUrl: './landing.scss',
})
export class Landing implements OnInit, OnDestroy {
  private router = inject(Router);
  private http = inject(HttpClient);
  private cdr = inject(ChangeDetectorRef);
  public themeService = inject(ThemeService);

  // Theme configuration states
  isColorMenuOpen = false;
  isThemeMenuOpen = false;
  isRolesMenuOpen = false;

  // Android APK Download State
  isApkGuideVisible = false;
  apkDownloadStarted = false;
  apkLoading = false;
  apkInfo: AndroidApkInfo = {
    available: true,
    platform: 'Android',
    version: '1.0.0',
    fileName: 'StaffHub-v1.0.0.apk',
    packageName: 'com.staffhubmobile',
    minAndroid: 'Android 8.0+',
    sizeBytes: null,
    sizeMB: 107.3,
    updatedAt: null,
    downloadUrl: '/api/app-download/android',
    releaseNotes: [
      'Unified login with instant Role Switcher (ESS, Reporting Manager & HR Admin)',
      'AI Face Attendance with live camera photo capture & full GPS street address',
      'Geofenced Swipe In/Out with custom office/remote radius verification',
      'Leave, Short Leave, Regularization, Holidays & My Team Attendance',
      'Profile photo upload directly from phone gallery & persistent Remember Me',
      'Multi-tenant ready — all StaffHub companies use this single secure APK',
    ],
  };

  get apkDownloadHref(): string {
    if (this.apkInfo.directUrl) {
      return this.apkInfo.directUrl;
    }
    const rel = this.apkInfo.downloadUrl || '/api/app-download/android';
    if (rel.startsWith('http://') || rel.startsWith('https://')) {
      return rel;
    }
    return `${environment.apiBaseUrl}${rel}`;
  }

  get selectedColor(): string {
    return this.themeService.accentColor();
  }

  get isDarkMode(): boolean {
    return this.themeService.isDarkModeActive();
  }

  toggleDarkMode() {
    const nextMode: ThemeMode = this.isDarkMode ? 'light' : 'dark';
    this.themeService.setThemeMode(nextMode);
  }

  toggleThemeMenu() {
    this.isThemeMenuOpen = !this.isThemeMenuOpen;
    if (this.isThemeMenuOpen) this.isColorMenuOpen = false;
  }

  selectThemeMode(mode: ThemeMode) {
    this.themeService.setThemeMode(mode);
    this.isThemeMenuOpen = false;
  }

  selectColor(color: string) {
    this.themeService.setAccentColor(color as AccentColor);
    this.isColorMenuOpen = false;
  }

  toggleColorMenu() {
    this.isColorMenuOpen = !this.isColorMenuOpen;
    if (this.isColorMenuOpen) this.isThemeMenuOpen = false;
  }

  isModuleDialogVisible = false;
  selectedModule: any = null;

  shiftProgress: number = 0;
  loggedHoursStr: string = '00h 00m 00s';
  private timer: any;

  ngOnInit() {
    this.updateShiftProgress();
    this.loadApkInfo();
    this.timer = setInterval(() => {
      this.updateShiftProgress();
      this.cdr.detectChanges();
    }, 1000);
  }

  ngOnDestroy() {
    if (this.timer) {
      clearInterval(this.timer);
    }
  }

  loadApkInfo(): void {
    this.apkLoading = true;
    this.http.get<{ success: boolean; data: AndroidApkInfo }>(`${environment.apiBaseUrl}/api/app-download/info`).subscribe({
      next: (res) => {
        this.apkLoading = false;
        if (res?.success && res.data) {
          this.apkInfo = {
            ...this.apkInfo,
            ...res.data,
            releaseNotes: res.data.releaseNotes?.length ? res.data.releaseNotes : this.apkInfo.releaseNotes,
          };
        }
        this.cdr.markForCheck();
      },
      error: () => {
        this.apkLoading = false;
        this.cdr.markForCheck();
      },
    });
  }

  downloadAndroidApk(openGuide = true): void {
    if (!this.apkInfo.available) {
      this.isApkGuideVisible = true;
      this.cdr.markForCheck();
      return;
    }

    this.apkDownloadStarted = true;
    const link = document.createElement('a');
    link.href = this.apkDownloadHref;
    link.setAttribute('download', this.apkInfo.fileName || 'StaffHub-v1.0.0.apk');
    link.setAttribute('rel', 'noopener noreferrer');
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);

    if (openGuide) {
      this.isApkGuideVisible = true;
    }
    this.cdr.markForCheck();
  }

  openApkInstallGuide(): void {
    this.isApkGuideVisible = true;
    this.cdr.markForCheck();
  }

  updateShiftProgress() {
    const now = new Date();
    const start = new Date();
    start.setHours(10, 0, 0, 0);
    const end = new Date();
    end.setHours(19, 0, 0, 0);

    let progress = 0;
    if (now < start) {
      progress = 0;
      this.loggedHoursStr = '00h 00m 00s';
    } else if (now > end) {
      progress = 100;
      this.loggedHoursStr = '09h 00m 00s';
    } else {
      const elapsedMs = now.getTime() - start.getTime();
      const totalMs = end.getTime() - start.getTime();
      progress = (elapsedMs / totalMs) * 100;

      const totalSeconds = Math.floor(elapsedMs / 1000);
      const hours = Math.floor(totalSeconds / 3600);
      const minutes = Math.floor((totalSeconds % 3600) / 60);
      const seconds = totalSeconds % 60;

      this.loggedHoursStr = `${hours.toString().padStart(2, '0')}h ${minutes.toString().padStart(2, '0')}m ${seconds.toString().padStart(2, '0')}s`;
    }
    this.shiftProgress = progress;
  }

  moduleDetails: Record<string, any> = {
    'pre-onboarding': {
      title: 'Pre-Onboarding & Digital Offer Letters',
      icon: 'pi pi-send',
      lordIcon: 'https://cdn.lordicon.com/ljvjsnvh.json',
      bgClass: 'bg-sky-50 dark:bg-sky-950/20',
      textClass: 'text-sky-600',
      description: 'Send a secure tokenized candidate portal link for 8 mandatory documents, verify uploads, issue CTC offer letters with digital e-signature, and convert accepted candidates into employees in one click.',
      features: [
        'Tokenized public candidate upload portal (Aadhaar, PAN, degrees, bank & payslips)',
        'Digital Offer Letter builder with Annual CTC breakup & e-signature acceptance',
        'One-click Convert to Employee with zero duplicate records',
        'Automatic Pending Salary Setup sync into Employee Salary Preparation',
      ],
    },
    'onboarding': {
      title: 'Employee Onboarding & Directory',
      icon: 'pi pi-user-plus',
      lordIcon: 'https://cdn.lordicon.com/bhfjfgqz.json',
      bgClass: 'bg-indigo-50 dark:bg-indigo-950/20',
      textClass: 'text-indigo-600',
      description: 'Centralized employee profiles, reporting hierarchy, bank & PAN verification, document vault, and instant onboarding-to-payroll synchronization.',
      features: [
        'Complete employee directory with reporting manager & department mapping',
        'Bank details, IFSC, PAN & Aadhaar verification with masked payroll privacy',
        'Automatic pro-rata leave credit & salary readiness status on joining',
        'Works seamlessly across Web Portal and StaffHub Android Mobile App',
      ],
    },
    'mobile-face': {
      title: 'AI Face Attendance & Android Mobile App',
      icon: 'pi pi-camera',
      lordIcon: 'https://cdn.lordicon.com/zzcjjxew.json',
      bgClass: 'bg-violet-50 dark:bg-violet-950/20',
      textClass: 'text-violet-600',
      description: 'Native Expo React Native Android APK with live camera Face Clock-In/Out, full reverse-geocoded street address capture, gallery profile photos, and unified ESS + HR Admin role switching.',
      features: [
        'Live front-camera photo capture on swipe-in/out with filterable photo archive',
        'Captures exact GPS coordinates & full human-readable street address',
        'Unified Role Switcher dropdown (ESS, Manager & HR Admin in one app)',
        'Single multi-tenant APK — every registered company logs in securely',
      ],
    },
    'gps': {
      title: 'Live GPS Swipe & Geofencing',
      icon: 'pi pi-map-marker',
      lordIcon: 'https://cdn.lordicon.com/zzcjjxew.json',
      bgClass: 'bg-blue-50 dark:bg-blue-950/20',
      textClass: 'text-blue-600',
      description: 'Prevent buddy-punching with configurable office geofence radius validation, custom remote/field location permissions per employee, and auto 4:00 AM swipe-out protection.',
      features: [
        'Configurable office latitude/longitude & geofence radius',
        'Per-employee custom GPS work-location override for field/remote staff',
        'Device binding & HR admin device reset controls',
        'Automatic 4:00 AM swipe-out cron & real-time HR attendance pulse',
      ],
    },
    'regularization': {
      title: 'Attendance Regularization & Monthly Calendar',
      icon: 'pi pi-clock',
      lordIcon: 'https://cdn.lordicon.com/qznlhdss.json',
      bgClass: 'bg-amber-50 dark:bg-amber-950/20',
      textClass: 'text-amber-600',
      description: 'Reconcile missed swipes, late arrivals, and monthly attendance calendars with Reporting Manager and HR approvals synced directly into payroll paid days.',
      features: [
        'Color-coded Monthly Attendance Calendar with holidays & weekly offs',
        'Missing swipe & late-mark regularization requests with audit remarks',
        'Direct Reporting Manager & HR approval queues',
        'Automatic sync of approved paid days & LOP into monthly payroll',
      ],
    },
    'leave': {
      title: 'Leave Accruals, Short Leaves & Team Calendar',
      icon: 'pi pi-check-square',
      lordIcon: 'https://cdn.lordicon.com/egiwmiit.json',
      bgClass: 'bg-rose-50 dark:bg-rose-950/20',
      textClass: 'text-rose-600',
      description: 'Automated monthly leave credits (1.0 EL & 0.5 CL), half-day/full-day leave applications, short-leave requests, and live balance ledgers.',
      features: [
        'Automated monthly cron accruals (1.0 EL & 0.5 CL) + joining pro-rata credits',
        'Full-day, half-day & short-leave applications on Web and Mobile',
        'Manager & HR approval workflow with balance history ledger',
        'Approved paid & unpaid leaves automatically drive payroll LOP',
      ],
    },
    'salary-prep': {
      title: 'Employee Salary Preparation & Onboarding Sync',
      icon: 'pi pi-user-edit',
      lordIcon: 'https://cdn.lordicon.com/bgebyztw.json',
      bgClass: 'bg-teal-50 dark:bg-teal-950/20',
      textClass: 'text-teal-600',
      description: 'Unified HR Admin salary workbench displaying all company employees, 7 live KPIs, two-way Monthly/Annual CTC configuration, joining-month proration, revisions, hold/release, and one-click payroll runs.',
      features: [
        'Auto-fetches all onboarded employees (Pending Setup or Salary Not Configured)',
        'Two-way Monthly Salary <-> Annual CTC builder with custom component overrides',
        'Accurate joining-date & exit-date mid-month proration & decimal-safe LOP',
        'Append-only Salary Revision History (Previous -> Revised + Actor + Reason)',
      ],
    },
    'payroll': {
      title: 'Enterprise Payroll, Statutory Engine & PDF Payslips',
      icon: 'pi pi-calculator',
      bgClass: 'bg-emerald-50 dark:bg-emerald-950/20',
      textClass: 'text-emerald-600',
      description: 'Full end-to-end payroll lifecycle with country/state statutory policies (India PF, ESI, State PT, New/Old TDS, LWF, Gratuity & UAE WPS/EOSB), Maker-Checker approvals, 15 reports, and PDFKit payslips.',
      features: [
        '12+ Payroll screens: Dashboard, Settings, Components, Structures, Runs, Approvals & Reports',
        'Country-isolated statutory engine (never leaks Indian taxes into UAE companies)',
        'Maker-Checker approval lock preventing duplicate runs or silent edits',
        'Official individual ESS & HR bulk downloadable PDF payslips + 15 CSV/JSON reports',
      ],
    },
    'probation': {
      title: 'Probation & Performance Reviews',
      icon: 'pi pi-user-check',
      bgClass: 'bg-amber-50 dark:bg-amber-950/20',
      textClass: 'text-amber-600',
      description: 'Track 6-month probation milestones, structured appraisal cycles, manager ratings for direct reportees, and HR final confirmation approvals.',
      features: [
        'Manager evaluation strictly scoped to direct reportees',
        'Dedicated HR final rating & confirmation approval controls',
        'Probation end-date alerts, extensions & confirmation letters',
        'Full historical appraisal records per employee',
      ],
    },
    'expense': {
      title: 'Expense Claims & Payroll Reimbursement Sync',
      icon: 'pi pi-receipt',
      bgClass: 'bg-rose-50 dark:bg-rose-950/20',
      textClass: 'text-rose-600',
      description: 'Employees submit travel, meal, and operational expense claims with receipt uploads; approved claims sync straight into monthly payroll adjustments.',
      features: [
        'Itemized claims with receipt photo uploads & fullscreen viewer',
        'HR & Finance approval queue with claim tracking numbers',
        'One-click sync of approved expenses into non-taxable payroll adjustments',
        'Employee Expense Statement ledger export',
      ],
    },
    'ticket': {
      title: 'Support Helpdesk & Kanban Task Management',
      icon: 'pi pi-briefcase',
      bgClass: 'bg-purple-50 dark:bg-purple-950/20',
      textClass: 'text-purple-600',
      description: 'Internal IT/HR/Admin helpdesk ticketing paired with Kanban & Table work management boards for seamless day-to-day team execution.',
      features: [
        'Categorized HR, Admin & IT support tickets with comment timelines',
        'Kanban board & Table task tracking with priority & progress sliders',
        'Due date tracking, team assignment & status history',
        'Accessible across both Web Portal and Mobile App',
      ],
    },
    'exit': {
      title: 'Resignation, Exit Interviews & Offboarding',
      icon: 'pi pi-file-export',
      bgClass: 'bg-indigo-50 dark:bg-indigo-950/20',
      textClass: 'text-indigo-600',
      description: 'Structured digital offboarding workflow covering resignation applications, notice period countdowns, exit interview feedback, asset return, and exit-month salary proration.',
      features: [
        'Digital resignation submission & notice period tracking',
        'Exit interview feedback workflow with HR approval controls',
        'Last working day automatically prorates final-month payroll',
        'Immediate session invalidation upon employee deactivation',
      ],
    },
    'profile': {
      title: 'Employee Records & Directory',
      icon: 'pi pi-id-card',
      lordIcon: 'https://cdn.lordicon.com/bhfjfgqz.json',
      bgClass: 'bg-purple-50 dark:bg-purple-950/20',
      textClass: 'text-purple-600',
      description: 'Keep employee profiles, gallery avatars, documents, reporting hierarchy, and assigned company assets securely organized with strict company isolation.',
      features: [
        'Employee directory with search, filters & reporting manager assignment',
        'Gallery profile photo upload from Web or Android Mobile App',
        'Assigned company assets & authenticated document storage',
        'Strict multi-tenant company isolation at every API endpoint',
      ],
    },
    'calendar': {
      title: 'Monthly Attendance Calendar & Holidays',
      icon: 'pi pi-calendar',
      lordIcon: 'https://cdn.lordicon.com/bgebyztw.json',
      bgClass: 'bg-emerald-50 dark:bg-emerald-950/20',
      textClass: 'text-emerald-600',
      description: 'Visual monthly calendar combining daily punches, approved leaves, company holidays, weekly offs, and shift duration totals.',
      features: [
        'Visual color-coded daily attendance calendar',
        'Company-specific & global holiday calendar management',
        'Weekly off & half-day calculation synced to payroll',
        'Accessible in both ESS Web and StaffHub Android App',
      ],
    },
  };

  openModuleDetails(moduleKey: string) {
    this.selectedModule = this.moduleDetails[moduleKey];
    if (this.selectedModule) {
      this.isModuleDialogVisible = true;
      this.cdr.markForCheck();
    }
  }

  colorsList = ['indigo', 'emerald', 'violet', 'orange', 'amber', 'rose', 'blue', 'red'];

  get textColor() {
    const map: any = {
      indigo: 'text-indigo-600',
      emerald: 'text-emerald-600',
      violet: 'text-violet-600',
      orange: 'text-orange-500',
      amber: 'text-amber-500',
      rose: 'text-rose-600',
      blue: 'text-blue-600',
      red: 'text-red-600',
    };
    return map[this.selectedColor] || 'text-indigo-600';
  }

  get bgClass() {
    const map: any = {
      indigo: 'bg-indigo-600 hover:bg-indigo-700 focus:ring-indigo-500/20',
      emerald: 'bg-emerald-600 hover:bg-emerald-700 focus:ring-emerald-500/20',
      violet: 'bg-violet-600 hover:bg-violet-700 focus:ring-violet-500/20',
      orange: 'bg-orange-500 hover:bg-orange-600 focus:ring-orange-500/20',
      amber: 'bg-amber-500 hover:bg-amber-600 focus:ring-amber-500/20',
      rose: 'bg-rose-600 hover:bg-rose-700 focus:ring-rose-500/20',
      blue: 'bg-blue-600 hover:bg-blue-700 focus:ring-blue-500/20',
      red: 'bg-red-600 hover:bg-red-700 focus:ring-red-500/20',
    };
    return map[this.selectedColor] || 'bg-indigo-600 hover:bg-indigo-700';
  }

  get borderClass() {
    const map: any = {
      indigo: 'border-indigo-600 hover:bg-indigo-50/50 text-indigo-600 dark:hover:bg-indigo-950/20',
      emerald: 'border-emerald-600 hover:bg-emerald-50/50 text-emerald-600 dark:hover:bg-emerald-950/20',
      violet: 'border-violet-600 hover:bg-violet-50/50 text-violet-600 dark:hover:bg-violet-950/20',
      orange: 'border-orange-500 hover:bg-orange-50/50 text-orange-500 dark:hover:bg-orange-950/20',
      amber: 'border-amber-500 hover:bg-amber-50/50 text-amber-500 dark:hover:bg-amber-950/20',
      rose: 'border-rose-600 hover:bg-rose-50/50 text-rose-600 dark:hover:bg-rose-950/20',
      blue: 'border-blue-600 hover:bg-blue-50/50 text-blue-600 dark:hover:bg-blue-950/20',
      red: 'border-red-600 hover:bg-red-50/50 text-red-600 dark:hover:bg-red-950/20',
    };
    return map[this.selectedColor] || 'border-indigo-600 text-indigo-600';
  }

  get heroGradient() {
    const map: any = {
      indigo: 'from-indigo-600 via-indigo-700 to-emerald-500',
      emerald: 'from-emerald-600 via-emerald-700 to-teal-500',
      violet: 'from-violet-600 via-violet-700 to-pink-500',
      orange: 'from-orange-500 via-orange-600 to-yellow-500',
      amber: 'from-amber-500 via-amber-600 to-orange-500',
      rose: 'from-rose-600 via-rose-700 to-purple-500',
      blue: 'from-blue-600 via-blue-700 to-sky-500',
      red: 'from-red-600 via-red-700 to-orange-600',
    };
    return map[this.selectedColor] || 'from-indigo-600 via-indigo-700 to-emerald-500';
  }

  get textTintClass() {
    const map: any = {
      indigo: 'text-indigo-600 bg-indigo-50 dark:bg-indigo-950/40 dark:text-indigo-300',
      emerald: 'text-emerald-600 bg-emerald-50 dark:bg-emerald-950/40 dark:text-emerald-300',
      violet: 'text-violet-600 bg-violet-50 dark:bg-violet-950/40 dark:text-violet-300',
      orange: 'text-orange-500 bg-orange-50 dark:bg-orange-950/40 dark:text-orange-300',
      amber: 'text-amber-500 bg-amber-50 dark:bg-amber-950/40 dark:text-amber-300',
      rose: 'text-rose-600 bg-rose-50 dark:bg-rose-950/40 dark:text-rose-300',
      blue: 'text-blue-600 bg-blue-50 dark:bg-blue-950/40 dark:text-blue-300',
      red: 'text-red-600 bg-red-50 dark:bg-red-950/40 dark:text-red-300',
    };
    return map[this.selectedColor] || 'text-indigo-600 bg-indigo-50';
  }

  login(): void {
    this.router.navigate(['/login']);
  }

  registerCompany(): void {
    this.router.navigate(['/register-company']);
  }

  scrollTo(id: string): void {
    const section = document.getElementById(id);
    if (section) {
      section.scrollIntoView({
        behavior: 'smooth',
      });
    }
  }

  exploreFeatures(): void {
    this.scrollTo('features');
  }

  submitContactForm(event: Event) {
    event.preventDefault();
    alert('Thank you for reaching out! Our team will get back to you shortly.');
    (event.target as HTMLFormElement).reset();
  }
}
