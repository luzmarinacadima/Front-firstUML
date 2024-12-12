import { CommonModule } from '@angular/common';
import { Component, inject } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import {
  MatDialogModule,
  MatDialogRef,
} from '@angular/material/dialog';
import { MatInputModule } from '@angular/material/input';
import { ToastrService } from 'ngx-toastr';
import { PizarraService } from '../../../services/pizarra/pizarra.service';
import { LoginService } from '../../../services/auth/login.service';

@Component({
  selector: 'app-modal-asignacion',
  standalone: true,
  imports: [
    CommonModule,
    MatButtonModule,
    MatDialogModule,
    MatInputModule,
    ReactiveFormsModule,
  ],
  templateUrl: './modal-unirse.component.html',
  styleUrls: ['./modal-unirse.component.css'],
})
export class ModalUnirseComponent {
  formularioPizarra:any;
  toastr = inject(ToastrService);
  user_id:bigint=0n;
  constructor(
    formBuilder: FormBuilder,
    private dialogRef: MatDialogRef<ModalUnirseComponent>,
    private pizarraService: PizarraService,
    loginService:LoginService
  ) {
    loginService.user.subscribe({
      next:(user)=>{
        if(user){
          this.user_id=user.id
          console.log("user_id:" + this.user_id);
        }
      }
    })
    this.formularioPizarra = formBuilder.group({
      codigo: [null, Validators.required],
    });
  }

  unirse(): void {
    
      this.pizarraService
      .join(
          this.user_id,
          this.formularioPizarra.controls.codigo.value,
        )
        .subscribe({
          next: () => {
            this.cerrarDialogo();
            this.toastr.success('Registro creado exitosamente', 'Success');  
          },
          error: (error) => {
            this.cerrarDialogo();
            this.toastr.error('Hubo un problema al intentar unirte', 'Error');
          },
        });
  }
  cerrarDialogo(): void {
    this.dialogRef.close();
  }
}


