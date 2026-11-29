import { Component, OnInit, OnDestroy, ChangeDetectorRef } from '@angular/core';
import { FormBuilder, FormGroup, Validators } from '@angular/forms';
import { Router, RouterModule } from '@angular/router';
import { UserService } from '../../../shared/services/user-service';
import { AddressAutocompleteService, AddressSuggestion } from '../../../shared/services/address-autocomplete.service';
import { MessageService } from 'primeng/api';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormsModule } from '@angular/forms';
import { InputTextModule } from 'primeng/inputtext';
import { PasswordModule } from 'primeng/password';
import { ButtonModule } from 'primeng/button';
import { ToastModule } from 'primeng/toast';
import { FloatLabelModule } from 'primeng/floatlabel';
import { SelectModule } from 'primeng/select';
import { DialogModule } from 'primeng/dialog';

@Component({
  selector: 'app-register-company',
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    FormsModule,
    RouterModule,
    InputTextModule,
    PasswordModule,
    ButtonModule,
    ToastModule,
    FloatLabelModule,
    SelectModule,
    DialogModule
  ],
  templateUrl: './register-company.component.html',
  styleUrls: ['./register-company.component.scss'],
  providers: [MessageService]
})
export class RegisterCompanyComponent implements OnInit, OnDestroy {

  signupForm!: FormGroup;
  isProcess = false;

  addressSuggestions: AddressSuggestion[] = [];
  isSearchingAddress = false;
  showAddressDropdown = false;
  highlightedSuggestionIndex = -1;
  private addressSearchTimer: any = null;
  private addressAbortController: AbortController | null = null;

  industryOptions = [
    { label: 'IT & Software', value: 'IT & Software' },
    { label: 'Healthcare', value: 'Healthcare' },
    { label: 'Finance & Banking', value: 'Finance & Banking' },
    { label: 'Manufacturing', value: 'Manufacturing' },
    { label: 'Education', value: 'Education' },
    { label: 'Retail & E-Commerce', value: 'Retail & E-Commerce' },
    { label: 'Other', value: 'Other' }
  ];
  showOtherIndustryInput = false;

  constructor(
    private fb: FormBuilder,
    private router: Router,
    private userService: UserService,
    private addressAutocomplete: AddressAutocompleteService,
    private messageService: MessageService,
    private cdr: ChangeDetectorRef
  ) { }

  ngOnDestroy(): void {
    if (this.addressSearchTimer) clearTimeout(this.addressSearchTimer);
    if (this.addressAbortController) this.addressAbortController.abort();
  }

  companyLogoPreview: string | null = null;
  showLogoViewModal = false;

  viewLogo(): void {
    if (this.companyLogoPreview) {
      this.showLogoViewModal = true;
      this.cdr.markForCheck();
    }
  }

  ngOnInit(): void {
    this.signupForm = this.fb.group({
      companyName: ['', Validators.required],
      shortName: ['', Validators.required],
      companyEmail: ['', [Validators.required, Validators.email]],
      companyPhone: ['', [Validators.required, Validators.pattern('^[6-9][0-9]{9}$')]],
      address: ['', Validators.required],
      companyLogo: [''],
      officeLatitude: [''],
      officeLongitude: [''],
      allowedRadius: [200],
      industry: ['', Validators.required],
      otherIndustry: [''],
      empId: [''],
      fullName: ['', Validators.required],
      username: ['', Validators.required],
      email: ['', [Validators.email]],
      mobile: ['', [Validators.pattern('^[6-9][0-9]{9}$')]],
      password: ['', Validators.required]
    });
  }

  onRegisterLogoSelected(event: any): void {
    const file = event.target.files?.[0];
    if (!file) return;
    if (file.size > 3 * 1024 * 1024) {
      this.messageService.add({
        severity: 'error',
        summary: 'File Too Large',
        detail: 'Company logo image must be under 3MB.'
      });
      return;
    }
    const reader = new FileReader();
    reader.onload = (e: any) => {
      const logoBase64 = e.target.result as string;
      this.companyLogoPreview = logoBase64;
      this.signupForm.patchValue({ companyLogo: logoBase64 });
      this.cdr.markForCheck();
    };
    reader.readAsDataURL(file);
    if (event.target) {
      event.target.value = '';
    }
  }

  removeRegisterLogo(): void {
    this.companyLogoPreview = null;
    this.signupForm.patchValue({ companyLogo: '' });
    this.cdr.markForCheck();
  }

  onLogoError(event: any): void {
    event.target.src = 'assets/stubhub-com-banner-2.jpg';
  }

  get f2() { return this.signupForm.controls; }

  showConfirm = false;

  onRegisterClick() {
    if (this.signupForm.invalid) {
      this.signupForm.markAllAsTouched();
      return;
    }
    this.showConfirm = true;
  }

  confirmRegistration(confirm: boolean) {
    this.showConfirm = false;
    if (confirm) {
      this.submitSignUpForm();
    }
  }

  submitSignUpForm() {
    this.isProcess = true;

    const formVal = this.signupForm.value;
    const payload = {
      ...formVal,
      companyName: String(formVal.companyName || '').trim(),
      shortName: String(formVal.shortName || '').trim(),
      companyEmail: String(formVal.companyEmail || '').trim(),
      companyPhone: String(formVal.companyPhone || '').trim(),
      address: String(formVal.address || '').trim(),
      fullName: String(formVal.fullName || '').trim(),
      username: String(formVal.username || '').trim(),
      email: String(formVal.email || formVal.companyEmail || '').trim(),
      mobile: String(formVal.mobile || formVal.companyPhone || '').trim(),
      company_logo: this.companyLogoPreview || formVal.companyLogo
    };
    if (payload.industry === 'Other') {
      payload.industry = payload.otherIndustry || 'Other';
    }
    delete payload.otherIndustry;

    this.userService.registerCompany(payload).subscribe({
      next: (res: any) => {
        this.isProcess = false;
        this.messageService.add({
          severity: 'success',
          summary: 'Registration Submitted',
          detail: 'Company registration request submitted successfully. Awaiting Super Admin approval.'
        });
        setTimeout(() => {
          this.router.navigate(['/login']);
        }, 3000);
      },
      error: (err: any) => {
        this.isProcess = false;
        this.messageService.add({
          severity: 'error',
          summary: 'Error',
          detail: err?.error?.message || 'Registration failed'
        });
      }
    });
  }

  onIndustryChange(event: any) {
    this.showOtherIndustryInput = (event.value === 'Other');
    const otherIndustryControl = this.signupForm.get('otherIndustry');
    if (this.showOtherIndustryInput) {
      otherIndustryControl?.setValidators([Validators.required]);
    } else {
      otherIndustryControl?.clearValidators();
    }
    otherIndustryControl?.updateValueAndValidity();
  }

  onEmailInput(event: Event, controlName: string): void {
    const inputElement = event.target as HTMLInputElement;
    let value = inputElement.value;

    if (value.endsWith('@')) {
      value = value + 'gmail.com';
      const emailControl = this.signupForm.get(controlName);
      if (emailControl) {
        emailControl.setValue(value);
      }
    }
  }

  onlyNumbers(event: Event, controlName: string): void {
    const input = event.target as HTMLInputElement;
    let value = input.value.replace(/[^0-9]/g, '');
    if (value.length > 0 && !/^[6-9]/.test(value)) {
      value = value.replace(/^[^6-9]+/, '');
    }
    if (value.length > 10) {
      value = value.substring(0, 10);
    }
    input.value = value;
    this.signupForm.get(controlName)?.setValue(value, { emitEvent: false });
  }

  isLocating = false;

  getCurrentLocation() {
    if (navigator.geolocation) {
      this.isLocating = true;
      this.cdr.markForCheck();
      navigator.geolocation.getCurrentPosition(
        (position) => {
          const lat = position.coords.latitude;
          const lon = position.coords.longitude;
          const currentRadius = this.signupForm.get('allowedRadius')?.value || 200;

          this.signupForm.patchValue({
            officeLatitude: lat,
            officeLongitude: lon,
            allowedRadius: currentRadius
          });

          fetch(`https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lon}`)
            .then(response => response.json())
            .then(data => {
              this.isLocating = false;
              if (data && data.display_name) {
                this.signupForm.patchValue({ address: data.display_name });
                this.messageService.add({ severity: 'success', summary: 'Location Captured', detail: `Address and GPS coordinates (${lat.toFixed(4)}, ${lon.toFixed(4)}) captured.` });
              } else {
                this.messageService.add({ severity: 'warn', summary: 'GPS Captured', detail: `Coordinates (${lat.toFixed(4)}, ${lon.toFixed(4)}) captured. Please enter address manually.` });
              }
              this.cdr.markForCheck();
            })
            .catch(() => {
              this.isLocating = false;
              this.messageService.add({ severity: 'warn', summary: 'GPS Captured', detail: `Coordinates (${lat.toFixed(4)}, ${lon.toFixed(4)}) captured. Please enter address manually.` });
              this.cdr.markForCheck();
            });
        },
        () => {
          this.isLocating = false;
          this.messageService.add({ severity: 'error', summary: 'Location Error', detail: 'Permission denied or unable to retrieve location.' });
          this.cdr.markForCheck();
        },
        { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 }
      );
    } else {
      this.messageService.add({ severity: 'error', summary: 'Not Supported', detail: 'Geolocation is not supported by this browser.' });
    }
  }

  onAddressInput(event: Event): void {
    const value = String((event.target as HTMLInputElement)?.value || '').trim();
    this.highlightedSuggestionIndex = -1;

    // Clear stale coordinates if user edits address manually
    this.signupForm.patchValue({ officeLatitude: '', officeLongitude: '' }, { emitEvent: false });

    if (this.addressSearchTimer) clearTimeout(this.addressSearchTimer);
    if (this.addressAbortController) {
      this.addressAbortController.abort();
      this.addressAbortController = null;
    }

    if (value.length < 3) {
      this.addressSuggestions = [];
      this.showAddressDropdown = false;
      this.isSearchingAddress = false;
      this.cdr.markForCheck();
      return;
    }

    this.isSearchingAddress = true;
    this.showAddressDropdown = true;
    this.cdr.markForCheck();

    this.addressSearchTimer = setTimeout(async () => {
      this.addressAbortController = new AbortController();
      try {
        const results = await this.addressAutocomplete.search(value, this.addressAbortController.signal);
        this.addressSuggestions = results;
        this.showAddressDropdown = true;
      } catch (err: any) {
        if (err?.name !== 'AbortError') {
          this.addressSuggestions = [];
        }
      } finally {
        this.isSearchingAddress = false;
        this.cdr.markForCheck();
      }
    }, 350);
  }

  onAddressFocus(): void {
    if (this.addressSuggestions.length > 0) {
      this.showAddressDropdown = true;
      this.cdr.markForCheck();
    }
  }

  onAddressBlur(): void {
    setTimeout(() => {
      this.showAddressDropdown = false;
      this.cdr.markForCheck();
      this.geocodeAddressIfNeeded();
    }, 180);
  }

  onAddressKeydown(event: KeyboardEvent): void {
    if (!this.showAddressDropdown || this.addressSuggestions.length === 0) return;

    if (event.key === 'ArrowDown') {
      event.preventDefault();
      this.highlightedSuggestionIndex = (this.highlightedSuggestionIndex + 1) % this.addressSuggestions.length;
      this.cdr.markForCheck();
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      this.highlightedSuggestionIndex =
        (this.highlightedSuggestionIndex - 1 + this.addressSuggestions.length) % this.addressSuggestions.length;
      this.cdr.markForCheck();
    } else if (event.key === 'Enter' && this.highlightedSuggestionIndex >= 0) {
      event.preventDefault();
      this.selectAddressSuggestion(this.addressSuggestions[this.highlightedSuggestionIndex]);
    } else if (event.key === 'Escape') {
      this.showAddressDropdown = false;
      this.cdr.markForCheck();
    }
  }

  selectAddressSuggestion(suggestion: AddressSuggestion, event?: Event): void {
    if (event) event.preventDefault();
    const currentRadius = this.signupForm.get('allowedRadius')?.value || 200;
    this.signupForm.patchValue({
      address: suggestion.fullAddress,
      officeLatitude: suggestion.latitude,
      officeLongitude: suggestion.longitude,
      allowedRadius: currentRadius
    });
    this.addressSuggestions = [];
    this.showAddressDropdown = false;
    this.highlightedSuggestionIndex = -1;
    this.cdr.markForCheck();
  }

  geocodeAddressIfNeeded() {
    const address = this.signupForm.get('address')?.value;
    const existingLat = this.signupForm.get('officeLatitude')?.value;
    const existingLng = this.signupForm.get('officeLongitude')?.value;
    if (!address || address.length < 5 || (existingLat && existingLng)) return;

    this.addressAutocomplete.search(address)
      .then(results => {
        if (results && results.length > 0) {
          const currentRadius = this.signupForm.get('allowedRadius')?.value || 200;
          this.signupForm.patchValue({
            officeLatitude: results[0].latitude,
            officeLongitude: results[0].longitude,
            allowedRadius: currentRadius
          });
          this.cdr.markForCheck();
        }
      })
      .catch(() => { });
  }

  redirectToLogin() {
    this.router.navigate(['/login']);
  }
}