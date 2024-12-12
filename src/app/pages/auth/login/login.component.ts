import { Component} from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';
import { LoginService } from '../../../services/auth/login.service';
import { LoginRequest } from '../../../services/auth/loginRequest';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule],
  templateUrl: './login.component.html',
  styleUrls: ['./login.component.css'],  // Corrección aquí: styleUrls en lugar de styleUrl
})
export class LoginComponent {
  loginForm:any;
  loginError: String = "";
  generateUserError: String = "";

  constructor
  (
    fw:FormBuilder,
    private router: Router, 
    private loginService: LoginService
  ) {
    fw=new FormBuilder();
    this.loginForm=fw.group({
      email: ['', [Validators.email, Validators.required]],
      password: ['', Validators.required],
    });
   }
  get email() {
    return this.loginForm.controls.email;
  }

  get password() {
    return this.loginForm.controls.password;
  }

  onSubmit() {
    if (this.loginForm.valid) {
      this.loginError = "";
      this.generateUserError="";
      const loginRequest: LoginRequest = this.loginForm.value as LoginRequest;
      this.loginService.login(loginRequest).subscribe({
        error: (errorData) => {
          alert("Credenciales incorrectas")
          this.loginError = errorData.message;
        },
        complete: () => {
          console.info("Login completo");
          this.router.navigateByUrl('/dashboard');
          this.loginForm.reset();
        }
      });
    } else {
      this.loginForm.markAllAsTouched();
      alert("credenciales incorrectas.");
    }
  }
  irASeccionDeRegistro():void{
    this.router.navigateByUrl('register')
  }
}
