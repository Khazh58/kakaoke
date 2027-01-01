const express = require('express');
const http = require('http');
const WebSocket = require('ws');
const crypto = require('crypto');

const app = express();
app.use(express.static('public'));
app.get('/health', (_req,res)=>res.json({ok:true,service:'karaoke-link-signaling'}));
const server = http.createServer(app);
const wss = new WebSocket.Server({server, path:'/ws'});
const rooms = new Map();
const clients = new Map();

function send(ws,obj){if(ws && ws.readyState===WebSocket.OPEN)ws.send(JSON.stringify(obj));}
function roomCode(){return 'KL-'+crypto.randomInt(100000,999999);}
function leave(ws){
 const info=clients.get(ws);if(!info)return;
 if(info.room && rooms.has(info.room)){
  const r=rooms.get(info.room);
  if(info.role==='host'){for(const c of r.clients.values()){send(c.ws,{type:'error',message:'Host đã ngắt kết nối.'});clients.delete(c.ws)}rooms.delete(info.room);}
  else {r.clients.delete(info.id);if(r.host)send(r.host,{type:'peer-left',peerId:info.id});}
 }
 clients.delete(ws);
}
wss.on('connection',ws=>{
 ws.on('message',raw=>{
  let m;try{m=JSON.parse(raw.toString())}catch{return}
  if(m.type==='create-room'){
   leave(ws);let code;do{code=roomCode()}while(rooms.has(code));
   rooms.set(code,{host:ws,clients:new Map()});clients.set(ws,{role:'host',room:code,id:'host'});
   send(ws,{type:'room-created',room:code});return;
  }
  if(m.type==='join-room'){
   const code=String(m.room||'').toUpperCase();const r=rooms.get(code);
   if(!r){send(ws,{type:'error',message:'Không tìm thấy phòng. Kiểm tra mã hoặc yêu cầu Host tạo lại phòng.'});return}
   if(r.clients.size>=8){send(ws,{type:'error',message:'Phòng đã đủ 8 micro.'});return}
   leave(ws);const id=crypto.randomUUID();const name=String(m.name||'Micro').slice(0,24);
   r.clients.set(id,{ws,name});clients.set(ws,{role:'client',room:code,id});
   send(ws,{type:'joined',room:code,id});send(r.host,{type:'peer-joined',peerId:id,name});return;
  }
  if(m.type==='signal'){
   const info=clients.get(ws);if(!info)return;
   const r=rooms.get(info.room);if(!r)return;
   if(info.role==='client' && m.to==='host')send(r.host,{type:'signal',from:info.id,data:m.data});
   else if(info.role==='host' && r.clients.has(m.to))send(r.clients.get(m.to).ws,{type:'signal',from:'host',data:m.data});
  }
 });
 ws.on('close',()=>leave(ws));
 ws.on('error',()=>leave(ws));
});
const port=process.env.PORT||3000;
server.listen(port,'0.0.0.0',()=>console.log(`Karaoke Link listening on ${port}`));
