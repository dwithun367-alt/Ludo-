const express = require('express');
const path = require('path');
const http = require('http');
const { Server } = require('socket.io');
const app = express();
const server = http.createServer(app);
const io = new Server(server, { cors: { origin: "*" } });
app.use(express.static(__dirname));
app.get('/', (req, res) => { res.sendFile(path.join(__dirname, 'public', 'index.html')); });
let rooms = {};
io.on('connection', (socket) => {
  socket.on('createRoom', ({code, maxPlayers, name, color}) => {
    rooms[code] = { code, maxPlayers, players: [{id: socket.id, name, color, isHost: true}], started: false, pos: {}, turn: color };
    socket.join(code); socket.emit('roomUpdate', rooms[code]);
  });
  socket.on('joinRoom', ({code, name, color}) => {
    let r = rooms[code];
    if(!r) return socket.emit('joinError', 'Room nahi mila! Code check karo.');
    if(r.started) return socket.emit('joinError', 'Game already start ho gaya!');
    if(r.players.length >= r.maxPlayers) return socket.emit('joinError', 'Room full hai!');
    if(r.players.find(p=>p.color===color)) return socket.emit('joinError', 'Ye colour le liya gaya!');
    r.players.push({id: socket.id, name, color, isHost: false});
    socket.join(code); io.to(code).emit('roomUpdate', r);
  });
  socket.on('startGame', ({code}) => {
    let r = rooms[code]; if(!r) return; r.started = true;
    io.to(code).emit('gameStarted', r);
  });
  socket.on('move', ({code, pos, turn}) => {
    let r = rooms[code]; if(!r) return; r.pos = pos; r.turn = turn;
    socket.to(code).emit('moveUpdate', {pos, turn});
  });
  socket.on('dice', ({code, dice}) => { socket.to(code).emit('diceUpdate', {dice}); });
  socket.on('disconnect', () => {
    for(let code in rooms){
      rooms[code].players = rooms[code].players.filter(p=>p.id!==socket.id);
      if(rooms[code].players.length===0) delete rooms[code];
      else io.to(code).emit('roomUpdate', rooms[code]);
    }
  });
});
const PORT = process.env.PORT || 3000;
server.listen(PORT, ()=> console.log('Server chal raha hai port '+PORT));