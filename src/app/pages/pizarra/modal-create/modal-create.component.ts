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
  templateUrl: './modal-create.component.html',
  styleUrls: ['./modal-create.component.css'],
})
export class ModalCreateComponent {
  formularioPizarra:any;
  toastr = inject(ToastrService);
  user_id:bigint=0n;
  constructor(
    formBuilder: FormBuilder,
    private dialogRef: MatDialogRef<ModalCreateComponent>,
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
      nombre: [null, Validators.required],
      codigo: [null, Validators.required],
    });
  }

  save(): void {
    
      this.pizarraService
      .create(
          this.user_id,
          this.formularioPizarra.controls.nombre.value,
          this.formularioPizarra.controls.codigo.value   

        )
        .subscribe({
          next: () => {
            this.cerrarDialogo();
            this.toastr.success('Registro creado exitosamente', 'Success');  
          },
          error: () => {
            this.cerrarDialogo();
            this.toastr.error('Hubo un problema al crear el registro', 'Error');
          },
        });
  }
  cerrarDialogo(): void {
    this.dialogRef.close();
  }
}

