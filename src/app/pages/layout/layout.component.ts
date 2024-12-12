import { Component, OnInit } from '@angular/core';
import { Router, RouterOutlet } from '@angular/router';
import { LoginService } from '../../services/auth/login.service';
import { User } from '../../services/auth/user';
import { CommonModule } from '@angular/common';

@Component({
  selector: 'app-layout',
  standalone: true,
  imports: [RouterOutlet,CommonModule],
  templateUrl: './layout.component.html',
  styleUrl: './layout.component.css'
})
export class LayoutComponent implements OnInit {
title='layout';
estaLogueado:Boolean=false;
user?:User;
constructor(private router:Router,private loginService:LoginService){


}

ngOnInit(): void {
  const toke = sessionStorage.getItem('token');
  console.log('Token:', toke);
  let token:String=this.loginService.userToken;
console.log('token interceptado:',token);
  this.loginService.estaLogueado.subscribe({
    next:(estaLoguado) => {
      this.estaLogueado=estaLoguado;
      console.log(this.estaLogueado);
    },
    
  });
  this.loginService.user.subscribe({
    next:(user)=>{
      if (user) {
        this.user = user; 
      }
      console.log(user);
    }
  })
  
}
logout()
{
  this.loginService.logout();
  this.router.navigate(['/login'])
}
navegateDashboard(){
  this.router.navigate(['dashboard']);
}
navegatePizarra(){
  this.router.navigate(['pizarra/index']);
}
}
