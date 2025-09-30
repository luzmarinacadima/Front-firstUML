import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Injectable, Inject, PLATFORM_ID } from '@angular/core';
import { LoginRequest } from './loginRequest';
import { Observable, throwError, BehaviorSubject } from 'rxjs';
import { tap, map, catchError } from 'rxjs/operators';
import { User } from './user';
import { RegisterRequest } from './registerRequest';
import { environment } from '../../../environments/environment';

@Injectable({
  providedIn: 'root'
})
export class LoginService {

  estaLogueado: BehaviorSubject<boolean> = new BehaviorSubject<boolean>(false);
  token: BehaviorSubject<string> = new BehaviorSubject<string>("");
  user: BehaviorSubject<User | null> = new BehaviorSubject<User | null>(null);
  uri=environment.apiUrl;
  constructor(
    private http: HttpClient,
  
  ) {
    const token = sessionStorage.getItem("token");
    const user = sessionStorage.getItem("user");

    this.estaLogueado.next(token !== null);
    this.token.next(token || "");

    if (user) {
      this.user.next(JSON.parse(user));
    }

  }
  
  login(credentials: LoginRequest): Observable<any> {
    const url = `${this.uri}/comarapa/usuario/auth/iniciarSesion?email=${encodeURIComponent(credentials.email)}&password=${encodeURIComponent(credentials.password)}`;
    return this.http.get<any>(url).pipe(
      tap((userData) => {
        if (userData && userData.token) {
          sessionStorage.setItem("token", userData.token);
          sessionStorage.setItem("user", JSON.stringify(userData.usuarioTransferencia));
          this.token.next(userData.token);
          this.estaLogueado.next(true);
          this.user.next(userData.usuarioTransferencia);
          const toke = sessionStorage.getItem('token');
          const tokenn = userData.token;
          console.log('Token recibido:', tokenn);

          console.log('Token despues del loguin:', toke);
        } else {
          console.error('Respuesta inesperada del backend:', userData);
        }
      }),
      map((userData) => {
        return {
          token: userData.token,
          usuarioTransferencia: userData.usuarioTransferencia
        };
      }),
      catchError((error) => {
        console.error('Error en la solicitud:', error);
        return throwError(() => new Error('Algo falló. Por favor intente nuevamente.'));
      })
    );
  }
  register(credentials: RegisterRequest): Observable<any> {   
    console.log('Register credentials:', credentials);
    const url = `${this.uri}/comarapa/usuario/auth/registrate`;
    console.log(credentials)
    return this.http.post<any>(url,credentials).pipe(
      tap((userData) => {
        if (userData && userData.token) {
          sessionStorage.setItem("token", userData.token);
          sessionStorage.setItem("user", JSON.stringify(userData.usuarioTransferencia));
          this.token.next(userData.token);
          this.estaLogueado.next(true);
          this.user.next(userData.usuarioTransferencia);
          const toke = sessionStorage.getItem('token');
          const tokenn = userData.token;
          console.log('Token recibido:', tokenn);

          console.log('Token despues del register:', toke);
        } else {
          console.error('Respuesta inesperada del backend:', userData);
        }
      }),
      map((userData) => {
        return {
          token: userData.token,
          usuarioTransferencia: userData.usuarioTransferencia
        };
      }),
      catchError((error) => {
        console.error('Error en la solicitud:', error);
        return throwError(() => new Error('Algo falló. Por favor intente nuevamente.'));
      })
    );
  }
  getUser(): Observable<User | null> {
    return this.user.asObservable();
  }

  logout(): void {
    sessionStorage.removeItem("token");
    sessionStorage.removeItem("user");
    this.estaLogueado.next(false);
    this.token.next("");
    this.user.next(null);
  }


  private handleError(error: HttpErrorResponse) {
    if (error.status === 0) {
      console.error('Se ha producido un error', error.error);
    } else {
      console.error('Backend retornó el código de estado', error.status, error.error);
    }
    return throwError(() => new Error('Algo falló. Por favor intente nuevamente.'));
  }

  get tokenData(): Observable<string> {
    return this.token.asObservable();
  }

  get logueado(): Observable<boolean> {
    return this.estaLogueado.asObservable();
  }

  get userToken(): string {
    return this.token.value;
  }
}
