import { Component, OnInit } from '@angular/core';
import { FormBuilder, FormGroup, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { UserService } from '../../../shared/services/user-service';
import { AuthService } from '../../../shared/services/services/auth.service';
import { MessageService, ConfirmationService } from 'primeng/api';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormsModule } from '@angular/forms';
import { InputTextModule } from 'primeng/inputtext';
import { PasswordModule } from 'primeng/password';
import { CheckboxModule } from 'primeng/checkbox';
import { ButtonModule } from 'primeng/button';
import { TextareaModule } from 'primeng/textarea';
import { ToastModule } from 'primeng/toast';
import { FloatLabelModule } from 'primeng/floatlabel';
import { IconFieldModule } from 'primeng/iconfield';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { InputIconModule } from 'primeng/inputicon';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    FormsModule,
    InputTextModule,
    PasswordModule,
    CheckboxModule,
    ButtonModule,
    TextareaModule,
    ToastModule,
    ConfirmDialogModule,
    FloatLabelModule,
    IconFieldModule,
    InputIconModule
  ],
  templateUrl: './login.component.html',
  styleUrls: ['./login.component.scss']
})
export class LoginComponent implements OnInit {

  loginForm!: FormGroup;
  forgateForm!: FormGroup;
  createPassForm!: FormGroup;

  showPassword = false;
  showConfirmPassword = false;
  isProcess = false;

  formType: string = 'login';
  show = false;
  parameterType: string = '';
  display: string = 'none';

  constructor(
    private fb: FormBuilder,
    private router: Router,
    private userService: UserService,
    private authService: AuthService,
    private messageService: MessageService,
    private confirmationService: ConfirmationService
  ) { }

  ngOnInit(): void {
    this.loginForm = this.fb.group({
      username: ['', Validators.required],
      password: ['', Validators.required],
      rememberMe: [false]
    });

    this.forgateForm = this.fb.group({
      email: ['', Validators.required]
    });

    this.createPassForm = this.fb.group({
      email: ['', Validators.required],
      otp: ['', [Validators.required, Validators.pattern(/^\d{6}$/)]],
      password: ['', [Validators.required, Validators.minLength(6)]],
      confirmPassword: ['', Validators.required]
    });

    const savedRemember = localStorage.getItem('loginRememberMe');
    const username = localStorage.getItem('loginUser');
    const password = localStorage.getItem('loginPass');

    if (username && password && savedRemember !== 'false') {
      this.loginForm.patchValue({
        username,
        password,
        rememberMe: true
      });
    }
  }

  get f() { return this.loginForm.controls; }
  get f1() { return this.forgateForm.controls; }
  get f3() { return this.createPassForm.controls; }

  get isProccess() { return this.isProcess; }

  showPass() {
    this.show = !this.show;
  }

  onEmailInput(event: Event, controlName: string): void {
    const inputElement = event.target as HTMLInputElement;
    let value = inputElement.value;

    if (value.endsWith('@')) {
      value = value + 'gmail.com';
      const control = this.loginForm.get(controlName) || this.forgateForm.get(controlName) || this.createPassForm.get(controlName);
      if (control) {
        control.setValue(value);
      }
    }
  }

  togglePassword() {
    this.showPassword = !this.showPassword;
  }

  togglePasswordVisibility(field: string) {
    if (field === 'password') this.showPassword = !this.showPassword;
    if (field === 'confirmPassword') this.showConfirmPassword = !this.showConfirmPassword;
  }

  redirectForm(type: string, val: number) {
    if (type === 'signup') {
      this.router.navigate(['/register-company']);
      return;
    }
    if (type === 'forgotpassword') {
      this.router.navigate(['/forgot-password']);
      return;
    }
    this.formType = type;
  }

  gotoTermsCondition() { }

  submitLoginForm() {
    this.submitLogin();
  }

  submitForgatePasswordForm() {
    if (this.forgateForm.invalid) {
      this.forgateForm.markAllAsTouched();
      return;
    }

    const email = this.forgateForm.value.email;
    this.isProcess = true;

    this.authService.forgotPassword(email).subscribe({
      next: (res: any) => {
        this.isProcess = false;
        this.messageService.add({
          severity: 'success',
          summary: 'OTP Requested',
          detail: res?.message || 'If an account matches, a 6-digit verification code has been sent to the registered email.',
          life: 4000
        });

        this.createPassForm.patchValue({
          email,
          otp: '',
          password: '',
          confirmPassword: ''
        });

        this.formType = 'createPassword';
        this.forgateForm.reset();
      },
      error: (err: any) => {
        this.isProcess = false;
        const errorMsg = err?.error?.message || err?.message || 'Failed to request password reset OTP';
        this.messageService.add({
          severity: 'error',
          summary: 'Reset Request Failed',
          detail: errorMsg,
          life: 4000
        });
      }
    });
  }

  submitCreatePassForm() {
    if (this.createPassForm.invalid) {
      this.createPassForm.markAllAsTouched();
      return;
    }

    const { email, otp, password, confirmPassword } = this.createPassForm.value;

    if (password !== confirmPassword) {
      this.messageService.add({
        severity: 'error',
        summary: 'Validation Error',
        detail: 'Passwords do not match. Please enter matching passwords.',
        life: 4000
      });
      return;
    }

    this.isProcess = true;

    this.authService.resetPassword({ email, otp, password }).subscribe({
      next: (res: any) => {
        this.isProcess = false;
        this.messageService.add({
          severity: 'success',
          summary: 'Password Reset Successful',
          detail: res?.message || 'Password has been reset successfully. Please log in.',
          life: 5000
        });
        this.formType = 'login';
        this.createPassForm.reset();
      },
      error: (err: any) => {
        this.isProcess = false;
        const errorMsg = err?.error?.message || err?.message || 'Failed to reset password';
        this.messageService.add({
          severity: 'error',
          summary: 'Reset Failed',
          detail: errorMsg,
          life: 4000
        });
      }
    });
  }

  onCloseHandled() {
    this.display = 'none';
  }

  OnSubmitModal() {
    this.display = 'none';
  }

  submitLogin() {
    if (this.loginForm.invalid) {
      this.loginForm.markAllAsTouched();
      return;
    }

    const { username, password, rememberMe } = this.loginForm.value;
    const cleanUsername = String(username || '').trim();
    const shouldRemember = Boolean(rememberMe);

    if (!shouldRemember) {
      localStorage.removeItem('loginUser');
      localStorage.removeItem('loginPass');
      localStorage.setItem('loginRememberMe', 'false');
    }

    this.isProcess = true;

    this.authService.login({ username: cleanUsername, password }, shouldRemember).subscribe({
      next: (res: any) => {
        this.isProcess = false;
        if (shouldRemember) {
          localStorage.setItem('loginUser', cleanUsername);
          localStorage.setItem('loginPass', password);
          localStorage.setItem('loginRememberMe', 'true');
        }
        const name = this.authService.user()?.employeeName || 'User';
        this.messageService.add({
          severity: 'success',
          summary: 'Success',
          detail: `Welcome Back, ${name}!`,
          life: 4000
        });
        this.router.navigate([this.authService.getDashboardRoute()]);
      },
      error: (err: any) => {
        this.isProcess = false;
        const errorMessage = err?.error?.message || 'Invalid username/email or password. Please try again';
        this.messageService.add({
          severity: 'error',
          summary: 'Invalid Credentials',
          detail: errorMessage === 'Invalid username or password' ? 'Invalid username/email or password. Please try again' : errorMessage,
          life: 4000
        });
      }
    });
  }

  goToLandingPage() {
    this.router.navigate(['/landing']);
  }
}