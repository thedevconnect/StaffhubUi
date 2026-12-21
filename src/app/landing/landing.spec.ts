import { provideZonelessChangeDetection } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { provideNoopAnimations } from '@angular/platform-browser/animations';

import { Landing } from './landing';

describe('Landing', () => {
  let component: Landing;
  let fixture: ComponentFixture<Landing>;
  let httpMock: HttpTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Landing],
      providers: [
        provideZonelessChangeDetection(),
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        provideNoopAnimations(),
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(Landing);
    component = fixture.componentInstance;
    httpMock = TestBed.inject(HttpTestingController);
    fixture.detectChanges();
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('should load live Android APK metadata and open install guide on download', () => {
    const req = httpMock.expectOne((r) => r.url.endsWith('/api/app-download/info'));
    expect(req.request.method).toBe('GET');
    req.flush({
      success: true,
      data: {
        available: true,
        source: 'LOCAL_FILE',
        platform: 'Android',
        version: '1.0.0',
        fileName: 'StaffHub-v1.0.0.apk',
        packageName: 'com.staffhubmobile',
        minAndroid: 'Android 8.0+',
        sizeBytes: 112487256,
        sizeMB: 107.28,
        updatedAt: '2026-12-20T04:33:25.000Z',
        downloadUrl: '/api/app-download/android',
        releaseNotes: ['AI Face Attendance', 'Enterprise Payroll'],
      },
    });

    expect(component).toBeTruthy();
    expect(component.apkInfo.available).toBeTrue();
    expect(component.apkInfo.sizeMB).toBe(107.28);
    expect(component.apkDownloadHref).toContain('/api/app-download/android');

    component.openApkInstallGuide();
    expect(component.isApkGuideVisible).toBeTrue();

    component.openModuleDetails('salary-prep');
    expect(component.isModuleDialogVisible).toBeTrue();
    expect(component.selectedModule?.title).toContain('Employee Salary Preparation');
  });
});
