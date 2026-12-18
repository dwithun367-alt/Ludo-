const socket = io();
let myRoom="", myColor="", myTurn=false, coins=1250, diceValue=0, canMove=false;
const diceEl=document.getElementById('dice');

// 52 Steps Path - [row, col] 15x15 board
const MAIN_PATH=[
[6,1],[6,2],[6,3],[6,4],[6,5],[5,6],[4,6],[3,6],[2,6],[1,6],[0,6],[0,7],[0,8],
[1,8],[2,8],[3,8],[4,8],[5,8],[6,9],[6,10],[6,11],[6,12],[6,13],[6,14],[7,14],[8,14],
[8,13],[8,12],[8,11],[8,10],[8,9],[9,8],[10,8],[11,8],[12,8],[13,8],[14,8],[14,7],[14,6],
[13,6],[12,6],[11,6],[10,6],[9,6],[8,5],[8,4],[8,3],[8,2],[8,1],[8,0],[7,0],[6,0]
];
// Home Stretch - ghar tak ka rasta
const HOME_PATH={
  red:[[7,1],[7,2],[7,3],[7,4],[7,5],[7,6]],
  green:[[1,7],[2,7],[3,7],[4,7],[5,7],[6,7]]
};
const START_OFFSET={red:0, green:13};
const SAFE=[0,8,13,21,26,34,39,47]; // Safe cells - yaha kill nahi hoga

// Token state: -1 = ghar me, 0-51 = main path, 52-57 = home stretch
let tokens={
  red:[{pos:-1},{pos:-1},{pos:-1},{pos:-1}],
  green:[{pos:-1},{pos:-1},{pos:-1},{pos:-1}]
};
let homePos = {
  red: [[1.2,1.2],[1.2,3.2],[3.2,1.2],[3.2,3.2]],
  green: [[1.2,10.8],[1.2,12.8],[3.2,10.8],[3.2,12.8]]
};
function playSound(f,t=0.15){try{let c=new (window.AudioContext||window.webkitAudioContext)();let o=c.createOscillator(),g=c.createGain();o.connect(g);g.connect(c.destination);o.frequency.value=f;o.start();g.gain.exponentialRampToValueAtTime(.001,c.currentTime+t)}catch(e){}}

// Board cells banao
const board=document.getElementById('board');
for(let r=0;r<15;r++)for(let c=0;c<15;c++){
  let d=document.createElement('div');d.className='cell';d.style.gridRow=r+1;d.style.gridColumn=c+1;board.appendChild(d);
}

function getCoord(color,pos){
  if(pos<0) return null;
  if(pos<52){
    let idx=(START_OFFSET[color]+pos)%52;
    return MAIN_PATH[idx];
  } else {
    return HOME_PATH[color][pos-52];
  }
}
function placeToken(color,i){
  let el=document.getElementById(`token-${color}-${i}`);
  let t=tokens[color][i];
  if(t.pos===-1){
    // Ghar me hai to chhupa do
    el.style.display='none';
    return;
  } else {
    el.style.display='block';
    let coord=getCoord(color,t.pos);
    if(coord){ el.style.left=(coord[1]*24.4)+'px'; el.style.top=(coord[0]*24.4)+'px'; }
  }
}
function renderAll(){['red','green'].forEach(c=>{for(let i=0;i<4;i++) placeToken(c,i)})}
renderAll();

// JOIN - Pakka wala
function joinGame(){
  myRoom = document.getElementById('roomInput').value.trim().toUpperCase();
  console.log("Join dabaya, Room:", myRoom);
  if(!myRoom){
    alert('Pehle Room Code likho! Jaise LOVE123');
    return;
  }
  if(!socket.connected){
    alert('Server se connect nahi hua! Pehle npm start check karo');
    return;
  }
  socket.emit('joinRoom', myRoom);
  document.getElementById('status').innerText = 'Room: ' + myRoom + ' - Partner ka wait...';
  document.getElementById('status').style.color = 'green';
  playSound(600);
}

// Button ko JS se pakdo - onclick se better hai
document.getElementById('joinBtn').addEventListener('click', joinGame);

socket.on('connect', () => {
  console.log('Server se connect ho gaya! ID:', socket.id);
  document.getElementById('status').innerText = 'Server se connect ho gaya, ab Join dabao';
});

socket.on('connect_error', () => {
  document.getElementById('status').innerText = 'Server BAND hai! Terminal me npm start karo';
  document.getElementById('status').style.color = 'red';
});
socket.on('yourColor',c=>{myColor=c;document.getElementById('myColor').innerText='Tumhara Color: '+(c==='red'?'🔴 Red':'🟢 Green');document.getElementById('playerName').innerText=c==='red'?'Player 1 (Red)':'Player 2 (Green)';myTurn=(c==='red');updateTurn();});
socket.on('playerCount',n=>{document.getElementById('status').innerText=n+'/2 Players - Room: '+myRoom});
socket.on('gameStart',m=>{document.getElementById('status').innerText=m;playSound(900,.4);updateTurn();});
function updateTurn(){document.getElementById('turnText').innerText=myTurn?'TUMHARI BAARI - Dice Pheko!':'Partner ki baari...';}

function rollDice(){
  if(!myRoom) return alert('Pehle Join karo!');
  if(!myTurn) return alert('Partner ki baari hai!');
  if(canMove) return alert('Pehle goti chalao!');
  diceEl.classList.add('rolling'); playSound(400);
  let cnt=0; let iv=setInterval(()=>{
    diceEl.textContent=['⚀','⚁','⚂','⚃','⚄','⚅'][Math.floor(Math.random()*6)]; cnt++;
    if(cnt>7){clearInterval(iv); diceEl.classList.remove('rolling');
      let v=Math.floor(Math.random()*6)+1;
      socket.emit('diceRolled',{roomCode:myRoom,value:v,color:myColor});
    }
  },80);
}
socket.on('diceResult',d=>{
  diceEl.textContent=['⚀','⚁','⚂','⚃','⚄','⚅'][d.value-1]; playSound(800,.3);
  diceValue=d.value;
  if(d.color===myColor){
    canMove=true;
    // Kaunsi goti chal sakti hai? Highlight karo
    highlightMovable();
    if(!hasMovable()){
      setTimeout(()=>{ socket.emit('tokenMoved',{roomCode:myRoom,color:d.color,value:d.value,token:-1,pass:true}); },1000);
    }
  }
});
function hasMovable(){
  let list=tokens[myColor];
  for(let i=0;i<4;i++){
    if(list[i].pos===-1 && diceValue===6) return true;
    if(list[i].pos>=0 && list[i].pos+diceValue<=57) return true;
  } return false;
}
function highlightMovable(){
  document.querySelectorAll('.token').forEach(e=>e.classList.remove('selected'));
  tokens[myColor].forEach((t,i)=>{
    if(t.pos===-1 && diceValue===6) document.getElementById(`token-${myColor}-${i}`).classList.add('selected');
    else if(t.pos>=0 && t.pos+diceValue<=57) document.getElementById(`token-${myColor}-${i}`).classList.add('selected');
  });
}
// Goti pe click = chalao
['red','green'].forEach(c=>{for(let i=0;i<4;i++){
  document.getElementById(`token-${c}-${i}`).onclick=()=>{
    if(!canMove || c!==myColor) return;
    let t=tokens[c][i];
    if(t.pos===-1 && diceValue!==6) return alert('6 chahiye bahar nikalne ke liye!');
    if(t.pos>=0 && t.pos+diceValue>57) return alert('Zyada ho jayega!');
    socket.emit('tokenMoved',{roomCode:myRoom,color:c,value:diceValue,token:i});
  };
}});

socket.on('moveTokenOnBoard',d=>{
  if(d.pass){
    if(d.color===myColor) myTurn=false; else myTurn=true;
    canMove=false; updateTurn(); return;
  }
  animateMove(d.color,d.token,d.value,()=>{
    // Kill check
    checkKill(d.color,d.token);
    // 6 aaya to fir se baari, nahi to turn badlo
    if(d.value!==6){
      if(d.color===myColor) myTurn=false; else myTurn=true;
    }
    canMove=false;
    document.querySelectorAll('.token').forEach(e=>e.classList.remove('selected'));
    updateTurn();
  });
});

function animateMove(color,idx,steps,cb){
  let t=tokens[color][idx];
  if(t.pos===-1){ t.pos=0; placeToken(color,idx); playSound(700,.3); setTimeout(cb,400); return; }
  let moved=0;
  let iv=setInterval(()=>{
    t.pos++; moved++; placeToken(color,idx); playSound(600,0.08);
    if(moved>=steps){ clearInterval(iv);
      if(t.pos===57){ playSound(1000,.5); alert((color===myColor?'Tum':'Partner')+' ki goti GHAR pahuch gayi! 🎉'); coins+=100; document.getElementById('coinCount').innerText=coins; }
      setTimeout(cb,300);
    }
  },250);
}
function checkKill(color,idx){
  let t=tokens[color][idx];
  if(t.pos<0||t.pos>=52) return;
  let myIdx=(START_OFFSET[color]+t.pos)%52;
  if(SAFE.includes(myIdx)) return;
  let opp=color==='red'?'green':'red';
  tokens[opp].forEach((ot,oi)=>{
    if(ot.pos>=0 && ot.pos<52){
      let oppIdx=(START_OFFSET[opp]+ot.pos)%52;
      if(oppIdx===myIdx){
        ot.pos=-1; placeToken(opp,oi); playSound(200,.4);
        alert((color===myColor?'Tumne':'Partner ne')+' KILL kar diya! 💥');
      }
    }
  });
}
diceEl.onclick=rollDice;
document.getElementById('goBtn').onclick=rollDice;
// Goti pe click = usi ko chalao
['red','green'].forEach(c=>{
  for(let i=0;i<4;i++){
    document.getElementById(`token-${c}-${i}`).onclick = ()=>{
      if(!canMove) return alert('Pehle Dice pheko!');
      if(c !== myColor && myColor) return; // Online me sirf apni goti
      if(c !== turn) return alert('Tumhari baari nahi hai!');
      let t = tokens[c][i];
      if(t.pos===-1 && diceValue!==6) return alert('6 chahiye bahar nikalne ke liye!');
      if(t.pos>=0 && t.pos+diceValue>57) return alert('Zyada ho jayega!');
      // Is goti ko chalao
      animateMove(c, i, diceValue, ()=>{
        checkKill(c,i);
        if(diceValue!==6) turn = turn==='red'?'green':'red';
        canMove=false;
        updateTurn();
      });
    };
  }
});