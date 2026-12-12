// SANTEXX · API en Netlify Functions + Netlify Blobs
import cr from 'node:crypto';
import {getStore} from '@netlify/blobs';
const SEED={"msg": "GRACIAS POR CONFIAR", "com": 3, "wa": "543446588936", "products": [{"id": 1, "cat": "Diamantes infinitos", "name": "110 diamantes", "desc": "Sin límite de recargas", "rc": 1300, "cl": 1500, "stock": 999}, {"id": 2, "cat": "Diamantes infinitos", "name": "342 diamantes", "desc": "Sin límite de recargas", "rc": 4500, "cl": 4700, "stock": 999}, {"id": 3, "cat": "Diamantes infinitos", "name": "572 diamantes", "desc": "Sin límite de recargas", "rc": 6500, "cl": 6800, "stock": 999}, {"id": 4, "cat": "Diamantes infinitos", "name": "1166 diamantes", "desc": "Sin límite de recargas", "rc": 12000, "cl": 12800, "stock": 999}, {"id": 5, "cat": "Diamantes infinitos", "name": "2398 diamantes", "desc": "Sin límite de recargas", "rc": 23500, "cl": 23500, "stock": 999}, {"id": 6, "cat": "Diamantes infinitos", "name": "6160 diamantes", "desc": "Sin límite de recargas", "rc": 54000, "cl": 57500, "stock": 999}, {"id": 7, "cat": "Diamantes limitados", "name": "110 diamantes", "desc": "Una vez por ID · se valida la promoción", "rc": 900, "cl": 1100, "stock": 999}, {"id": 8, "cat": "Diamantes limitados", "name": "341 diamantes", "desc": "Una vez por ID · se valida la promoción", "rc": 3300, "cl": 3500, "stock": 999}, {"id": 9, "cat": "Diamantes limitados", "name": "572 diamantes", "desc": "Una vez por ID · se valida la promoción", "rc": 4700, "cl": 5500, "stock": 999}, {"id": 10, "cat": "Diamantes limitados", "name": "1166 diamantes", "desc": "Una vez por ID · se valida la promoción", "rc": 9600, "cl": 10800, "stock": 999}, {"id": 11, "cat": "Diamantes limitados", "name": "2398 diamantes", "desc": "Una vez por ID · se valida la promoción", "rc": 17500, "cl": 20300, "stock": 999}, {"id": 12, "cat": "Diamantes limitados", "name": "6160 diamantes", "desc": "Una vez por ID · se valida la promoción", "rc": 47500, "cl": 49500, "stock": 999}, {"id": 13, "cat": "Pases y fragmentos", "name": "Pase Booyah x ID", "desc": "Entrega por ID", "rc": 2300, "cl": 2300, "stock": 999}, {"id": 14, "cat": "Pases y fragmentos", "name": "Fragmentos", "desc": "Precio por unidad · cantidad personalizable", "rc": 60, "cl": 60, "stock": 999}, {"id": 15, "cat": "Pases y fragmentos", "name": "Aumento pase de nivel completo", "desc": "Pase de nivel completo", "rc": 5500, "cl": 5500, "stock": 999}]};
const store=()=>getStore({name:'santexx',consistency:'strong'});
let db,PEND=[];
const save=()=>{db.rev++;db._d=1};
const E=(c,m)=>Object.assign(new Error(m),{c});
const sh=(p,s=cr.randomBytes(16).toString('hex'))=>s+':'+cr.scryptSync(p,s,32).toString('hex');
const ck=(p,h)=>{try{const[s,x]=h.split(':');return cr.timingSafeEqual(Buffer.from(x,'hex'),cr.scryptSync(p,s,32))}catch{return false}};
const now=()=>new Date().toLocaleString('es-AR',{timeZone:'America/Argentina/Buenos_Aires'});
let _i=0;const nid=()=>(_i=Math.max(_i+1,Date.now()));

async function loadDb(){const S=store();let d=await S.get('db',{type:'json'});
  if(!d){const ap=process.env.ADMIN_PASS||cr.randomBytes(5).toString('hex');
    d={...SEED,rev:1,secret:cr.randomBytes(32).toString('hex'),users:[{u:'admin',h:sh(ap),role:'admin',bal:0}],orders:[],recs:[],tick:[],mov:[]};await S.setJSON('db',d)}
  return d}
async function flush(){const S=store();for(const[n,b]of PEND)await S.set('img/'+n,b);PEND=[];if(db._d){delete db._d;await S.setJSON('db',db)}}
const sign=s=>cr.createHmac('sha256',db.secret).update(s).digest('hex');
const mk=u=>{const b=Buffer.from(JSON.stringify({u,e:Date.now()+30*864e5})).toString('base64url');return b+'.'+sign(b)};
const who=r=>{const[b,s]=(r.headers.get('authorization')||'').slice(7).split('.');
  if(!b||!s||s.length!==64||!cr.timingSafeEqual(Buffer.from(s),Buffer.from(sign(b))))return null;
  try{const t=JSON.parse(Buffer.from(b,'base64url'));return t.e>Date.now()?db.users.find(x=>x.u===t.u)||null:null}catch{return null}};

function img(d){const m=/^data:image\/(jpeg|png|webp);base64,([A-Za-z0-9+/=]+)$/.exec(d||'');if(!m)throw E(400,'Imagen inválida');
  const b=Buffer.from(m[2],'base64');if(b.length>3e6)throw E(400,'Imagen muy grande');
  const h=cr.createHash('sha256').update(b).digest('hex'),n=h+'.'+m[1];
  PEND.push([n,b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength)]);return{h,url:'/u/'+n}}
const mv=(u,k,a,n)=>{db.mov.unshift({u,k,a,n,d:now()});db.mov.length=Math.min(db.mov.length,500)};
const qm=p=>/caja/i.test(p.name)?10:/fragmento/i.test(p.name)?35:0,stk=p=>/booyah|caja|fragmento/i.test(p.name);
const dup=(ref,h)=>db.orders.some(o=>o.pay&&o.st!=='rechazado'&&(o.ref===ref||o.h===h))||db.recs.some(r=>r.st!=='rechazado'&&(r.ref===ref||r.h===h));

function buy(u,b){
  if(u.role==='admin')throw E(403,'El administrador no compra');
  const p=db.products.find(x=>x.id===b.pid&&!x.off);if(!p)throw E(400,'Producto no disponible');
  const uid=String(b.uid||'').trim(),q=Math.floor(+b.q||0),m=qm(p);
  if(!/^\d{5,12}$/.test(uid))throw E(400,'UID inválido (solo números)');
  if(m?q<m:q!==1)throw E(400,m?'La cantidad mínima es '+m:'Este producto se pide de a 1');
  if(stk(p)&&p.stock<q)throw E(400,'Sin stock suficiente');
  const tr=b.pay==='transf',fee=u.role==='revendedor'&&tr?(db.com||0)/100:0;
  const t=+((u.role==='revendedor'?p.rc:p.cl)*q*(1+fee)).toFixed(2);
  const o={id:nid(),u:u.u,name:p.name,pid:p.id,val:p.cat==='Diamantes limitados',uid,q,t,note:String(b.note||db.msg||'').slice(0,120),rg:b.rg==='US'?'US':'SAC',d:now()};
  if(tr){const ref=String(b.ref||'').trim();if(ref.length<4)throw E(400,'Ingresá el número de operación');
    const g=img(b.img);if(dup(ref,g.h))throw E(400,'Este comprobante ya fue usado');
    Object.assign(o,{pay:'transf',ref,h:g.h,img:g.url,st:'pago pendiente'})}
  else{if(u.bal<t)throw E(400,'Saldo insuficiente. Pedí una recarga al administrador.');
    u.bal=+(u.bal-t).toFixed(2);mv(u.u,'Compra',-t,p.name+' · UID '+uid);o.st='pendiente'}
  p.stock-=q;db.orders.unshift(o);save();
}
function rec(u,b){
  const amt=+b.amt,ref=String(b.ref||'').trim();
  if(!(amt>0&&amt<=1e8))throw E(400,'Ingresá el monto transferido');
  if(ref.length<4)throw E(400,'Ingresá el número de operación del comprobante');
  const g=img(b.img);if(dup(ref,g.h))throw E(400,'Este comprobante ya fue enviado');
  db.recs.unshift({id:nid(),u:u.u,amt,ref,mt:'ars',img:g.url,h:g.h,d:now(),st:'pendiente'});save();
}
function tick(u,b){
  const t=String(b.t||'').trim().slice(0,1000);if(!t)throw E(400,'Completá el mensaje');
  if(b.id){const k=db.tick.find(x=>x.id===b.id&&x.u===u.u);if(!k)throw E(404,'Consulta inexistente');
    if(k.st==='cerrado')throw E(400,'Consulta cerrada');k.m.push({a:0,by:u.u,t,d:now()});k.st='abierto'}
  else{const s=String(b.s||'').trim().slice(0,80);if(!s)throw E(400,'Completá el asunto y el mensaje');
    db.tick.unshift({id:nid(),u:u.u,s,st:'abierto',d:now(),m:[{a:0,by:u.u,t,d:now()}]})}
  save();
}
function pw(u,b){
  if(!ck(String(b.old||''),u.h))throw E(400,'La contraseña actual no coincide');
  if(String(b.new||'').length<6)throw E(400,'La nueva debe tener al menos 6 caracteres');
  u.h=sh(String(b.new));save();
}
function admin(u,b){
  if(u.role!=='admin')throw E(403,'Sin permiso');
  if(b.rev!==db.rev)throw E(409,'Conflicto');
  const d=b.data||{};let nu=null;
  if(Array.isArray(d.users)){const old=Object.fromEntries(db.users.map(x=>[x.u,x]));
    nu=d.users.map(x=>({u:String(x.u),role:old[x.u]&&old[x.u].role==='admin'?'admin':x.role==='revendedor'?'revendedor':'cliente',
      bal:+x.bal||0,h:x.p?sh(String(x.p)):old[x.u]&&old[x.u].h})).filter(x=>x.h);
    if(!nu.some(x=>x.u===u.u&&x.role==='admin'))throw E(400,'No podés quitar al administrador')}
  if(nu)db.users=nu;
  ['products','orders','recs','tick'].forEach(k=>{if(Array.isArray(d[k]))db[k]=d[k]});
  if(Array.isArray(d.mov))db.mov=d.mov.slice(0,500);
  ['msg','wa','payinfo','rules','payusdt'].forEach(k=>{if(typeof d[k]==='string')db[k]=d[k]});
  ['com','cot'].forEach(k=>{if(typeof d[k]==='number'&&isFinite(d[k]))db[k]=d[k]});
  save();
}
const strip=u=>({u:u.u,role:u.role,bal:u.bal});
function view(u){
  const base={msg:db.msg,com:db.com,wa:db.wa,payinfo:db.payinfo,rules:db.rules,cot:db.cot,payusdt:db.payusdt};
  if(u.role==='admin')return{...base,products:db.products,users:db.users.map(strip),orders:db.orders,recs:db.recs,tick:db.tick,mov:db.mov};
  const my=x=>x.u===u.u,tot={};
  db.users.filter(x=>x.role==='revendedor').forEach(x=>tot[x.u]=0);db.orders.forEach(o=>{if(o.u in tot)tot[o.u]+=o.t});
  return{...base,products:db.products.map(p=>u.role==='revendedor'?{...p,cl:undefined}:{...p,rc:undefined}),
    users:[strip(u)],orders:db.orders.filter(my),recs:db.recs.filter(my),tick:db.tick.filter(my),mov:db.mov.filter(my),
    rk:Object.entries(tot).sort((a,b)=>b[1]-a[1]).map(([n,v])=>[n===u.u?n:'·',v])};
}

const J=(c,o)=>new Response(JSON.stringify(o),{status:c,headers:{'Content-Type':'application/json','Cache-Control':'no-store'}});
const tries={};
export default async (req,ctx)=>{try{
  const url=new URL(req.url),p=url.pathname;PEND=[];
  const m=/^\/u\/([a-f0-9]{64}\.(jpeg|png|webp))$/.exec(p);
  if(m){const b=await store().get('img/'+m[1],{type:'arrayBuffer'});if(!b)throw E(404,'No encontrado');
    return new Response(b,{headers:{'Content-Type':'image/'+m[2],'X-Content-Type-Options':'nosniff','Cache-Control':'private, max-age=86400'}})}
  let body={};if(req.method!=='GET'){try{body=await req.json()}catch{throw E(400,'JSON inválido')}}
  db=await loadDb();const r=p.replace(/^\/api\//,'');
  if(r==='login'){const ip=ctx.ip||'x',t=tries[ip]=(tries[ip]||[]).filter(x=>x>Date.now()-6e5);
    if(t.length>=10)throw E(429,'Demasiados intentos. Esperá unos minutos.');
    const u=db.users.find(x=>x.u===String(body.u||'').trim().toLowerCase());
    if(!u||!ck(String(body.p||''),u.h)){t.push(Date.now());throw E(401,'Usuario o contraseña incorrectos')}
    return J(200,{token:mk(u.u)})}
  const u=who(req);if(!u)throw E(401,'Sesión vencida. Ingresá de nuevo.');
  if(r==='state')return J(200,url.searchParams.get('since')==db.rev?{rev:db.rev,same:1}:{rev:db.rev,me:u.u,state:view(u)});
  if(r==='buy')buy(u,body);else if(r==='rec')rec(u,body);else if(r==='tick')tick(u,body);
  else if(r==='pw')pw(u,body);else if(r==='admin'&&req.method==='PUT')admin(u,body);else throw E(404,'No encontrado');
  await flush();return J(200,{ok:1,rev:db.rev});
}catch(e){if(!e.c)console.error(e);return J(e.c||500,{error:e.c?e.message:'Error del servidor'})}};
export const config={path:['/api/*','/u/*']};
