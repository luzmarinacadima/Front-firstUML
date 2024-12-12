import { Component} from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';
import { LoginService } from '../../../services/auth/login.service';
import { RegisterRequest } from '../../../services/auth/registerRequest';

@Component({
  selector: 'app-register',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule],
  templateUrl: './register.component.html',
  styleUrls: ['./register.component.css'],  // Corrección aquí: styleUrls en lugar de styleUrl
})
export class RegisterComponent {
  registerForm:any;
  loginError: String = "";
  generateUserError: String = "";

  constructor
  (
    fw:FormBuilder,
    private router: Router, 
    private loginService: LoginService
  ) {
    fw=new FormBuilder();
    this.registerForm=fw.group({
      name:['', [Validators.required]],
      email: ['', [Validators.email, Validators.required]],
      password: ['', Validators.required],
    });
   }
  get email() {
    return this.registerForm.controls.email;
  }

  get password() {
    return this.registerForm.controls.password;
  }
  get name(){
    return this.registerForm.controls.name
  }

  onSubmit() {
    if (this.registerForm.valid) {
      this.loginError = "";
      this.generateUserError="";
      const registerRequest: RegisterRequest = this.registerForm.value as RegisterRequest;
      this.loginService.register(registerRequest).subscribe({
        error: (errorData) => {
          alert("Credenciales incorrectas")
          this.loginError = errorData.message;
        },
        complete: () => {
          console.info("Login completo");
          this.router.navigateByUrl('/dashboard');
          this.registerForm.reset();
        }
      });
    } else {
      this.registerForm.markAllAsTouched();
      alert("credenciales incorrectas.");
    }
  }
}
