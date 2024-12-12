import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { catchError, Observable, throwError } from 'rxjs';
import { Pizarra } from './pizarra';
import { environment } from '../../../environments/environment';

@Injectable({
  providedIn: 'root'
})
export class PizarraService {
  uri=environment.apiUrl;
  constructor(
   private http:HttpClient ,
  ) { }

  create(userId: bigint, nombre: string, codigo: string): Observable<any> {
    return this.http.get<any>(`${this.uri}/comarapa/pizarra/crear`, {
      params: {
        userId: userId.toString(),
        nombre: nombre,
        codigo: codigo
      }
    }).pipe(
      catchError(this.handleError)
    );
}
get(userId:bigint):Observable<Pizarra[]>{
  
  return this.http.get<Pizarra[]>(`${this.uri}/comarapa/pizarra/get`,{
    params:{
      userId:userId.toString()
    }
  }).pipe(
    catchError(this.handleError)
  )
}
save(id:number,jsonEntity:string,jsonLink:string):Observable<any>{
  return this.http.get<any>(`${this.uri}/comarapa/pizarra/guardar`, {
    params: {
      id:id.toString(),
      jsonEntity:jsonEntity,
      jsonLink:jsonLink
    }
  }).pipe(
    catchError(this.handleError)
  )
}
delete(id:number):Observable<any>{
  return this.http.delete<any>(`${this.uri}/comarapa/pizarra/eliminar`,{
    params:{
      id:id.toString()
    }
  }).pipe(
    catchError(this.handleError)
  )
}
join(userId:bigint,codigoPizarra:string):Observable<any>{
  return this.http.get<any>(`${this.uri}/comarapa/usuario/participante/unirse`,{
    params:{
      userId:userId.toString(),
      codigoPizarra:codigoPizarra
    }
  }).pipe(
    catchError(this.handleError)
  )
}

  private handleError(error:HttpErrorResponse){
    if(error.status===0){
      console.error('Se ha producio un error ', error.error);
    }
    else{
      console.error('Backend retornó el código de estado ', error.status, error.error);
    }
    return throwError(()=> new Error('Algo falló. Por favor intente nuevamente.'));
  }
}
