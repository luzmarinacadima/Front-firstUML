import { Component, inject, Inject } from '@angular/core';
import { MatDialog } from '@angular/material/dialog';
import { ModalCreateComponent } from '../modal-create/modal-create.component';
import { CommonModule } from '@angular/common';
import { PizarraService } from '../../../services/pizarra/pizarra.service';
import { Pizarra } from '../../../services/pizarra/pizarra';
import { LoginService } from '../../../services/auth/login.service';
import { MatListModule } from '@angular/material/list';
import { FormsModule, ReactiveFormsModule } from '@angular/forms';
import {MatButtonModule} from '@angular/material/button';
import {MatIconModule} from '@angular/material/icon';
import { MatCardModule } from '@angular/material/card';
import { MatChipsModule } from '@angular/material/chips';
import { Router } from '@angular/router';
import { ToastrService } from 'ngx-toastr';
import { ModalUnirseComponent } from '../modal-unirse/modal-unirse.component';


@Component({
  selector: 'app-pizarra-index',
  standalone: true,
  imports: [
    CommonModule ,
    MatListModule,
    FormsModule,
    ReactiveFormsModule,
    MatButtonModule, 
    MatIconModule,
    MatCardModule,
    MatChipsModule,
  ],
  templateUrl: './pizarra-index.component.html',
  styleUrl: './pizarra-index.component.css',

})
export class PizarraIndexComponent {
  userId:bigint=0n;
  pizarras?:Pizarra[];
  toas=inject(ToastrService)
  
constructor(
  private matDialog:MatDialog,
  private pizarraService:PizarraService ,
  private loginService:LoginService,
  private route:Router
){

  this.cargarPizarra()

}
cargarPizarra():void{
this.loginService.user.subscribe({
  next:(user)=>{
    if(user!=null){
    this.userId=user.id   
  }
}
})
this.getPizarras();
}
private getPizarras():void{
  this.pizarraService.get(this.userId).subscribe({
    next:(data)=>{
      this.pizarras=data;
      console.log(this.pizarras)
    }
   })
}
abrirModal():void{
  const dialogRef = this.matDialog.open(ModalCreateComponent, {
    width: '600px',
  });

  dialogRef.afterClosed().subscribe((result) => {
    console.log('The dialog was closed');
    this.cargarPizarra()
  });

}
abrirModalParaUnirse():void{
  const dialog=this.matDialog.open(ModalUnirseComponent,{
    width: '300px',
  })
  dialog.afterClosed().subscribe((result)=>{
    this.getPizarras()
  })
}
entrar(pizarra:Pizarra):void{
  console.log("entrando con pizarra al pizarra/paint:",pizarra)
  this.route.navigate(['pizarra/paint'],{queryParams:{
    id:pizarra.id,
    jsonEntity:pizarra.jsonEntity,
    jsonLink:pizarra.jsonLink,
    rol:pizarra.rol
  }})
}
eliminar(id:number):void{
  if (confirm("¿Estás seguro de que quieres eliminar esta pizarra?")) {
    this.pizarraService.delete(id).subscribe({
        error: () => {
            this.toas.error('Hubo un problema al eliminar el registro', 'Error');
        },
        complete: () => {
            this.toas.success("Eliminación exitosa");
            this.getPizarras();
        }
    });
}
}
}
