import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';

@Injectable({
  providedIn: 'root'
})
export class SocketService  {
private socket:WebSocket

  constructor() {
    this.socket = new WebSocket('ws://localhost:3000');
   }
   public connect(): Observable<any> {
    return new Observable(observer => {
      this.socket.onmessage = (event) => observer.next(event.data);
      this.socket.onerror = (event) => observer.error(event);
      this.socket.onclose = () => observer.complete();
    });
  }
  public sendMessageNewEntity(data:any,cliente_id:any): void {
 
    const mensaje={
      "cliente_id":cliente_id,
      "tipo":"nueva entidad",
      "data":data
    }
    const mensajeJson=JSON.stringify(mensaje)
    this.socket.send(mensajeJson);
  }
  public sendMessageNewLink(data:any,cliente_id:any){
    const mensaje={
      "tipo":"nuevo enlace",
      "cliente_id":cliente_id,
      "data":data,
    }
    const mensajeJson=JSON.stringify(mensaje)
    console.log("server json:",mensajeJson)
    this.socket.send(mensajeJson);
  }
  public updateEntity(data:any,cliente_id:any,bloqueado:boolean){
    const mensaje={
      "cliente_id":cliente_id,
      "bloqueado":bloqueado,
      "tipo":"update entidad",
      "data":data
    }
    const mensajeJson=JSON.stringify(mensaje)
    this.socket.send(mensajeJson);
  }
  public editLink(data:any,cliente_id:any,bloqueado:boolean){
    const mensaje={
      "tipo":"editar enlace",
      "bloqueado":bloqueado,
      "cliente_id":cliente_id,
      "data":data,
    }
    const mensajeJson=JSON.stringify(mensaje)
    this.socket.send(mensajeJson);
  }
}

