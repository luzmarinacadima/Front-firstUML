const WebSocket = require('ws');

// Crear el servidor WebSocket en el puerto 3000
const wss = new WebSocket.Server({ port: 3000 });

wss.on('connection', (ws) => {
  console.log('Cliente conectado');

  // Enviar mensaje al cliente cuando se conecte
  ws.send('Bienvenido al servidor WebSocket');

  // Escuchar mensajes del cliente
  ws.on('message', (message) => {
    console.log('Mensaje recibido del cliente:', message);

    // Retransmitir mensaje a todos los clientes conectados
    wss.clients.forEach((client) => {
      if (client.readyState === WebSocket.OPEN) {
        client.send(`${message}`);
      }
    });
  });

  // Notificar cuando un cliente se desconecta
  ws.on('close', () => {
    console.log('Cliente desconectado');
  });
});

console.log('Servidor WebSocket corriendo en ws://localhost:3000');
