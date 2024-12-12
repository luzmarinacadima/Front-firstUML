import { Routes } from '@angular/router';
import { LayoutComponent } from './pages/layout/layout.component';
import { DashboardComponent } from './pages/dashboard/dashboard.component';
import { loginGuard } from './guards/login.guard';
import { LoginComponent } from './pages/auth/login/login.component';
import { PizarraIndexComponent } from './pages/pizarra/pizarra-index/pizarra-index.component';
import { PizarrPaintComponent } from './pages/pizarra/pizarra-paint/pizarr-paint.component';
import { RegisterComponent } from './pages/auth/register/register.component';

export const routes: Routes = [
    { path: 'login', component: LoginComponent },
    { path: 'register', component: RegisterComponent },
    { path: '', redirectTo: '/login', pathMatch: 'full' },

    {
    path: '',
    component:LayoutComponent,
    children: [
      {
        path: 'dashboard',
        component: DashboardComponent,
        canActivate:[loginGuard]
      },
      {
        path:'pizarra/index',
        component: PizarraIndexComponent,
        canActivate:[loginGuard]
      },
      {
        path:'pizarra/paint',
        component: PizarrPaintComponent,
        canActivate:[loginGuard]
      }
    ]
},
{ path: '**', redirectTo: '/dashboard' }

];
