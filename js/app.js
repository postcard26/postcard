const $=s=>document.querySelector(s);
const ls={get(k){try{return localStorage.getItem(k)}catch(e){return null}},set(k,v){try{localStorage.setItem(k,v)}catch(e){}}};
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const POSTS=[['#e9e4d6','Crema'],['#1c1a17','Negro'],['#7a5a3e','Madera'],['#f6f6f2','Blanco'],['#2c4b3a','Pino'],['#243556','Noche']];
const COLORS=[['#a8321f','Lacre'],['#d62b1f','Rojo'],['#d08e98','Rosa'],['#c4973a','Mostaza'],['#8fa58e','Salvia'],['#2c4b3a','Pino'],['#3d8696','Petróleo'],['#243556','Noche'],['#a89ccf','Lavanda'],['#5c3a78','Ciruela'],['#4e2a3f','Vino'],['#efe8d9','Marfil'],['#26231f','Carbón']];
const SEALS=[['#c4973a','Latón'],['#c3c6c6','Plata'],['#f3efe6','Crema'],['#d08e98','Rosa'],['#a8321f','Lacre'],['#2c4b3a','Pino'],['#26231f','Carbón']];
const MATS=[['mate','Mate','aterciopelado'],['brillante','Brillante','couché'],['metalizado','Metalizado','espejo'],['holografico','Holográfico','tornasol'],['estampado','Estampado','lunares'],['navidad','Navidad','rayas y copos']];
const FORMS=[['arco','Clásico'],['caja','Cúbico'],['cilindro','Tubo']];
const DEF={form:'arco',mat:'brillante',color:'#2c4b3a',flag:'#d62b1f',post:'#1c1a17'};
let fullErr='',ownerKey=null,settings=null,clockOff=0,xm=false,xmaEnv=false;
let db=null,slug=null,boxD=null,owner=false,style={...DEF},letters=[],unsub=null,inside=false,pk=null,openId=null;
let env={mat:'brillante',color:'#a8321f',seal:'#c4973a'},dName='',dText='',shared='',wob=0,yaw=.6;

/* ---------- 3D ---------- */
const R=new THREE.WebGLRenderer({antialias:true,alpha:true});R.setPixelRatio(Math.min(devicePixelRatio,2));$('#cv').appendChild(R.domElement);
const S=new THREE.Scene(),C=new THREE.PerspectiveCamera(38,1,.05,80);
S.add(new THREE.HemisphereLight(0xffffff,0xb9bcb0,1));
const sun=new THREE.DirectionalLight(0xffffff,.8);sun.position.set(4,8,6);S.add(sun);
const inl=new THREE.PointLight(0xfff0d8,0,5);
const B=1.45,L=3.2,FM={arco:{y:0,min:0,w:1.7},cilindro:{y:-.45,min:-.8,w:1.3},caja:{y:0,min:0,w:1.7}};
const holo=[];
const P={mate:[.95,0],brillante:[.25,.1],metalizado:[.3,.85],holografico:[.2,.5],estampado:[.8,0],navidad:[.45,.05]};
function mkMat(m,c,flap){
 const [r,me]=P[m]||P.mate,est=m==='estampado'||m==='navidad',nav=m==='navidad',h=m==='holografico';
 const mt=new THREE.MeshStandardMaterial({color:est?'#fff':h?'#ddd':c,roughness:r,metalness:me,side:2});
 if(m==='metalizado')mt.emissive=new THREE.Color(c).multiplyScalar(.3);
 if(h)holo.push(mt);
 if(est||flap){const cv=document.createElement('canvas');cv.width=cv.height=256;const x=cv.getContext('2d');x.fillStyle=est?c:'#fff';x.fillRect(0,0,256,256);
  if(nav){x.fillStyle='rgba(255,255,255,.9)';for(let i=-4;i<10;i++){x.beginPath();x.moveTo(i*52,0);x.lineTo(i*52+20,0);x.lineTo(i*52+20-256,256);x.lineTo(i*52-256,256);x.fill()}x.fillStyle='#fffbf0';x.font='26px serif';x.fillText('❄',100,140)}else if(est){x.fillStyle='#fffbf0';for(let i=0;i<5;i++)for(let j=0;j<5;j++){x.beginPath();x.arc(26+i*51+(j%2)*18,26+j*51,9,0,7);x.fill()}}
  if(flap){x.strokeStyle='rgba(0,0,0,.3)';x.lineWidth=5;x.beginPath();x.moveTo(8,8);x.lineTo(128,150);x.lineTo(248,8);x.stroke()}
  mt.map=new THREE.CanvasTexture(cv);mt.map.wrapS=mt.map.wrapT=THREE.RepeatWrapping}
 return mt}
function mkEnv(en){
 const a=mkMat(en.mat,en.color),t=mkMat(en.mat,en.color,1);
 const o=new THREE.Mesh(new THREE.BoxGeometry(.4,.012,.27),[a,a,t,a,a,a]);
 const s=new THREE.Mesh(new THREE.CylinderGeometry(.03,.03,.008,16),new THREE.MeshStandardMaterial({color:en.seal,roughness:.4,metalness:.2}));
 s.position.set(0,.01,.02);o.add(s);return o}
// ground
const ground=new THREE.Mesh(new THREE.CylinderGeometry(4.6,4.6,.3,64),new THREE.MeshStandardMaterial({color:'#e6e7df',roughness:1}));ground.position.y=-.15;S.add(ground);
const sc=document.createElement('canvas');sc.width=sc.height=128;{const x=sc.getContext('2d'),g=x.createRadialGradient(64,64,4,64,64,64);g.addColorStop(0,'rgba(0,0,0,.35)');g.addColorStop(1,'rgba(0,0,0,0)');x.fillStyle=g;x.fillRect(0,0,128,128)}
const blob=new THREE.Mesh(new THREE.PlaneGeometry(3.2,3.2),new THREE.MeshBasicMaterial({map:new THREE.CanvasTexture(sc),transparent:true,depthWrite:false}));blob.rotation.x=-Math.PI/2;blob.position.y=.01;S.add(blob);
const root=new THREE.Group();S.add(root);
const envG=new THREE.Group();let door=null,flagG=null,bodyG=null,fixG=null,flagA=-Math.PI/2;
const meshes=new Map();
const CREAM='#1c1a17',DK=new THREE.MeshStandardMaterial({color:'#15130f',roughness:.4,metalness:.5}),SL=new THREE.MeshStandardMaterial({color:'#cfd2d4',roughness:.25,metalness:.9});
const prof=()=>{const p=[[-.85,0],[-.85,.55]];for(let i=1;i<=28;i++){const a=Math.PI-i/28*Math.PI;p.push([Math.cos(a)*.85,.55+Math.sin(a)*.85])}p.push([.85,0]);return p};
function ribbon(pts,len){const v=[],u=[],ix=[],n=pts.length;pts.forEach(([x,y],i)=>{v.push(x,y,-len/2,x,y,len/2);u.push(i/(n-1),0,i/(n-1),1);if(i<n-1){const a=i*2;ix.push(a,a+1,a+2,a+1,a+3,a+2)}});const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(v,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(u,2));g.setIndex(ix);g.computeVertexNormals();return g}
function build(){
 root.remove(bodyG);root.remove(fixG);const f=FM[style.form],m=mkMat(style.mat,style.color);
 const g=new THREE.Group();g.position.y=B;bodyG=g;
 const add=(geo,mat,fn)=>{const o=new THREE.Mesh(geo,mat);fn&&fn(o);g.add(o);return o};
 let cap,wx=.87;
 if(style.form==='arco'){
  add(ribbon(prof(),L),m);
  const sh=new THREE.Shape(prof().map(([x,y])=>new THREE.Vector2(x,y)));cap=()=>new THREE.ShapeGeometry(sh);
  add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(prof().map(([x,y])=>new THREE.Vector3(x,y,L/2))),90,.024,8),m);
 }else if(style.form==='caja'){
  add(new THREE.PlaneGeometry(1.7,L),m,o=>{o.rotation.x=Math.PI/2;o.position.y=1.3});
  [-.85,.85].forEach(x=>add(new THREE.PlaneGeometry(L,1.3),m,o=>{o.rotation.y=Math.PI/2;o.position.set(x,.65,0)}));
  cap=()=>new THREE.PlaneGeometry(1.7,1.3).translate(0,.65,0);
 }else{
  wx=.83;add(new THREE.CylinderGeometry(.8,.8,L,40,1,true,0,Math.PI*2).rotateX(Math.PI/2).rotateZ(Math.PI/2),m);
  cap=()=>new THREE.CircleGeometry(.8,40,0,Math.PI*2);
 }
 add(new THREE.PlaneGeometry(f.w,L),new THREE.MeshStandardMaterial({color:new THREE.Color(style.mat==='holografico'?'#999':style.color).multiplyScalar(.6),side:2,roughness:.9}),o=>{o.rotation.x=-Math.PI/2;o.position.y=f.y});
 add(cap(),m,o=>o.position.z=-L/2);
 door=new THREE.Group();door.position.set(0,f.y,L/2);g.add(door);
 const dm=new THREE.Mesh(cap(),m);dm.position.y=style.form==='cilindro'?-f.y:0;door.add(dm);
 if(style.form==='arco'){const hk=new THREE.Mesh(new THREE.TorusGeometry(.07,.013,8,20,Math.PI*1.5),DK);hk.position.set(0,1.43,.03);hk.rotation.z=Math.PI/2;door.add(hk)}
 else{const kn=new THREE.Mesh(new THREE.SphereGeometry(.06,12,12),new THREE.MeshStandardMaterial({color:'#c4973a',metalness:.6,roughness:.3}));kn.position.set(0,dm.position.y+.55,.04);door.add(kn)}
 const fm=new THREE.MeshStandardMaterial({color:style.flag,roughness:.45,metalness:.1}),fy=style.form==='cilindro'?.05:.3;
 flagG=new THREE.Group();flagG.position.set(wx,fy,.45);
 const ar=new THREE.Mesh(new THREE.BoxGeometry(.04,.85,.07),fm);ar.position.set(.05,.4,0);
 const pl=new THREE.Mesh(new THREE.BoxGeometry(.03,.2,.34),fm);pl.position.set(.05,.78,.14);flagG.add(ar,pl);g.add(flagG);
 const mp=new THREE.Mesh(new THREE.BoxGeometry(.05,.16,.2),DK);mp.position.set(wx+.02,fy,.45);
 const rv=new THREE.Mesh(new THREE.CylinderGeometry(.028,.028,.03,12),SL);rv.rotation.z=Math.PI/2;rv.position.set(wx+.06,fy,.45);g.add(mp,rv);
 inl.position.set(0,f.y+.6,.4);g.add(inl);g.add(envG);
 fixG=new THREE.Group();const cm=new THREE.MeshStandardMaterial({color:style.post||'#e9e4d6',roughness:.7});
 const bx=(w,h,d,x,y,z,rz)=>{const o=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),cm);o.position.set(x,y,z);if(rz)o.rotation.z=rz;fixG.add(o);return o};
 const sy=B+f.min-.04,H=B+1.55;
 bx(.22,H,.22,-1.3,H/2,0);bx(.36,.16,.36,-1.3,.08,0);bx(.34,.07,.34,-1.3,H+.035,0);
 const cn=new THREE.Mesh(new THREE.ConeGeometry(.22,.18,4),cm);cn.position.set(-1.3,H+.16,0);cn.rotation.y=Math.PI/4;fixG.add(cn);
 bx(1.15,.07,2.4,0,sy,0);bx(.8,.13,.2,-.9,sy-.06,0);
 [-.7,.7].forEach(z=>{bx(1.09,.07,.06,-.9,sy-.51,z,.94);const t=new THREE.Mesh(new THREE.TorusGeometry(.12,.02,8,20),cm);t.position.set(-.88,sy-.3,z);fixG.add(t)});
 root.add(g,fixG);
 layout();
}
function rnd(id,k){let h=k;for(const c of id)h=(h*31+c.charCodeAt(0))%9973;return h/9973}
function layout(){
 const f=FM[style.form];
 letters.forEach((l,i)=>{const o=meshes.get(l.id);if(!o)return;const ly=Math.floor(i/24),k=i%24;
  o.position.set((k%3-1)*.42+(rnd(l.id,3)-.5)*.05,f.y+.008+ly*.016,.85-Math.floor(k/3)*.34);o.rotation.y=(rnd(l.id,7)-.5)*.5;o.userData.id=l.id})}
function sync(){
 const ids=new Set(letters.map(l=>l.id));
 meshes.forEach((o,id)=>{if(!ids.has(id)){envG.remove(o);meshes.delete(id)}});
 letters.forEach(l=>{if(!meshes.has(l.id)){const o=mkEnv(l.env||env);meshes.set(l.id,o);envG.add(o)}});layout()}
const pv=new THREE.Group();pv.visible=false;S.add(pv);let pvM=null;
function updPv(){if(pvM)pv.remove(pvM);pvM=mkEnv(env);pvM.scale.setScalar(3.4);pv.add(pvM)}
updPv();
// camera
const o1=new THREE.Vector3(),i1=new THREE.Vector3(),k1=new THREE.Vector3(),k2=new THREE.Vector3();let e=0,vy=0,last=performance.now();
function loop(t){
 requestAnimationFrame(loop);const dt=Math.min(.05,(t-last)/1e3);last=t;
 e+=((inside?1:0)-e)*(1-Math.exp(-dt*4));const k=e*e*(3-2*e),f=FM[style.form];
 const y=yaw*(1-k),as=innerWidth/innerHeight,zs=as<1?Math.min(1.8,.8/as):1;o1.set(Math.sin(y)*8.2*zs,3.8*zs,Math.cos(y)*8.2*zs);i1.set(0,B+f.y+.62,L/2-.25);
 C.position.lerpVectors(o1,i1,k);k1.set(0,1.7,0);k2.set(0,B+f.y+.05,.05);k1.lerp(k2,k);C.lookAt(k1);
 const W=innerWidth,H=innerHeight;C.fov=38+((as<1?Math.min(100,70+(1-as)*55):70)-38)*k;vy+=((W>820?0:(pk?.27:.1))*H-vy)*.12;C.setViewOffset(W,H,W>820?-W*.13*(1-k):0,W>820?0:vy,W,H);C.updateProjectionMatrix();
 if(door)door.rotation.x=Math.min(1,e*3)*Math.PI/2*.96;
 inl.intensity=1.3*k;
 if(flagG){const tg=letters.length?0:-Math.PI/2;flagA+=(tg-flagA)*.08;flagG.rotation.x=flagA+Math.sin(t/60)*wob*.15;wob*=.96}
 holo.forEach((m,i)=>m.color.setHSL((t/9000+i*.07)%1,.55,.78));
 if(xm)xl.forEach((m,i)=>m.emissiveIntensity=.35+.9*Math.abs(Math.sin(t/420+i*1.7)));
 pv.visible=pk==='env'||pk==='msg';if(pv.visible){k2.set(W>820?-390/W:0,W>820?0:.55,.5).unproject(C).sub(C.position).normalize();pv.position.copy(C.position).addScaledVector(k2,5);pv.lookAt(C.position);pvM.scale.setScalar(W>820?3.4:2.6);pvM.rotation.set(Math.PI/2,Math.sin(t/900)*.15,0);pv.translateY(Math.sin(t/700)*.04)}
 R.render(S,C)}
function size(){R.setSize(innerWidth,innerHeight);C.aspect=innerWidth/innerHeight}
addEventListener('resize',size);size();
// input
const ray=new THREE.Raycaster(),mv=new THREE.Vector2();let dn=null;
R.domElement.addEventListener('pointerdown',ev=>{dn={x:ev.clientX,y:ev.clientY,m:0,t:performance.now(),T:ev.pointerType==='touch'?10:6}});
addEventListener('pointermove',ev=>{if(!dn)return;const dx=ev.clientX-dn.x;dn.m=Math.max(dn.m,Math.abs(dx)+Math.abs(ev.clientY-dn.y));if(!inside&&dn.m>dn.T){yaw-=dx*.006;dn.x=ev.clientX}});
addEventListener('pointerup',ev=>{if(!dn||ev.target!==R.domElement){dn=null;return}const m=dn.m,dt=performance.now()-dn.t,T=dn.T;dn=null;if(m>T||dt>500||(e>.03&&e<.97))return;
 mv.set(ev.clientX/innerWidth*2-1,-(ev.clientY/innerHeight)*2+1);ray.setFromCamera(mv,C);
 if(!inside){if(ray.intersectObject(root,true).length){inside=true;if(pk==='env'||pk==='msg')pk=null;ui()}return}
 const h=ray.intersectObjects([...meshes.values()],false)[0];
 if(h){openId=h.object.userData.id;if(owner&&!locked())openGrid(openId);else{pk='read';ui()}}else{inside=false;if(pk==='read')pk=null;ui()}});

/* ---------- UI ---------- */
const nm=(a,c)=>(a.find(x=>x[0]===c)||[])[1]||'';
const sw=(a,c,k)=>`<div class="sw">${a.map(([v,n])=>`<button class="dot${v===c?' on':''}" style="background:${v}" data-k="${k}" data-v="${v}" title="${n}" aria-label="${n}"></button>`).join('')}</div>`;
const ch=(a,c,k)=>`<div class="chips">${a.map(([v,n,s])=>`<button class="chip${v===c?' on':''}" data-k="${k}" data-v="${v}">${n}${s?`<i>${s}</i>`:''}</button>`).join('')}</div>`;
const fmt=t=>new Date(t).toLocaleDateString('es-ES',{day:'numeric',month:'long',year:'numeric'});
const now=()=>Date.now()+clockOff;
const unlockD=()=>new Date(settings?settings.open_at:'2999-01-01T00:00:00Z');
const locked=()=>now()<unlockD().getTime();
const MAD={timeZone:'Europe/Madrid'};
function madParts(t){const p={};new Intl.DateTimeFormat('en-GB',{...MAD,month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).formatToParts(new Date(t)).forEach(x=>p[x.type]=x.value);return{md:p.month+'-'+p.day,hm:p.hour+':'+p.minute}}
const openWhen=()=>{const d=unlockD(),f=new Intl.DateTimeFormat('es-ES',{...MAD,day:'numeric',month:'long'}).format(d),h=madParts(d).hm;return 'el '+f+(h==='00:00'?'':' a las '+h)};
const resta=()=>{const ms=unlockD()-now(),d=Math.ceil(ms/864e5);if(ms>=864e5)return d+' '+(d==1?'día':'días');const h=Math.ceil(ms/36e5);if(ms>=36e5)return h+' '+(h==1?'hora':'horas');const m=Math.max(1,Math.ceil(ms/6e4));return m+' '+(m==1?'minuto':'minutos')};
const X='<button class="x" data-a="close" aria-label="Cerrar">✕</button>';
function info(){
 const el=$('#info');
 if(!slug){el.innerHTML=`<h1>Un buzón<br>para tus cartas</h1><p class="meta">Crea el tuyo y deja que te escriban.</p><hr>${devBoxes.length?`<div style="margin-bottom:14px"><p class="meta" style="margin:0 0 8px">Bienvenido de nuevo</p><button class="btn" data-a="mine">${devBoxes.length>1?'Mis buzones ('+devBoxes.length+')':'Abrir mi buzón'}</button></div>`:''}<input id="nm" maxlength="30" placeholder="¿Cómo te llamas?" autocomplete="off"><div style="display:flex;align-items:center;flex-wrap:wrap"><button class="btn" id="mk" data-a="make" disabled>Crear mi buzón</button><a class="ul" data-a="login" style="margin:0 0 0 18px">Tengo un código</a></div><div class="err" id="er"></div>`;return}
 if(!boxD){el.innerHTML=`<h1>Abriendo…</h1>`;return}
 const n=letters.length,a=esc(boxD.name);
 el.innerHTML=`<h1>El buzón<br>de ${a}</h1><p class="meta">Creado el ${fmt(boxD.createdAt)}</p><hr><p class="cnt"><b>${n} ${n==1?'carta':'cartas'} en el buzón</b><br>${locked()?`Se abren en ${resta()}, ${openWhen()}.`:owner?'Solo tú puedes abrirlas.':`Solo ${a} puede abrirlas.`}</p>`+
 (owner?`<div style="display:flex;align-items:center;flex-wrap:wrap;gap:10px">${!locked()&&n?'<button class="btn" data-a="grid">Leer mis cartas</button>':''}<button class="btn" data-a="share">${shared||'Compartir mi buzón'}</button><a class="ul" data-a="code" style="margin-left:0;margin-top:14px">Mi código de acceso</a></div>`
 :`<div style="display:flex;align-items:center;flex-wrap:wrap"><button class="btn" data-a="write">Dejar una carta</button><a class="ul" href="#">Crear el mío</a></div>`)}
function panel(){
 const p=$('#panel');if(!pk){p.hidden=true;return}p.hidden=false;let h='';const a=boxD?esc(boxD.name):'';
 if(pk==='style')h=`<div class="ph"><div><h2>Tu buzón</h2><p>Elige cómo se ve</p></div>${X}</div><div class="pb"><label>Forma</label>${ch(FORMS,style.form,'form')}<label>Material</label>${ch(matsA(),style.mat,'mat')}<label>Color<i>${nm(COLORS,style.color)}</i></label>${sw(COLORS,style.color,'color')}<label>Bandera<i>${nm(COLORS,style.flag)}</i></label>${sw(COLORS,style.flag,'flag')}<label>Poste<i>${nm(POSTS,style.post)}</i></label>${sw(POSTS,style.post,'post')}</div><div class="pf">${slug?'<button class="btn" data-a="savestyle">Listo</button>':'<button class="btn" data-a="create">Crear mi buzón</button>'}</div>`;
 else if(pk==='env')h=`<div class="ph"><div><h2>Una carta para ${a}</h2><p>Elige el sobre</p></div>${X}</div><div class="pb"><label>Material</label>${ch(matsA(),env.mat,'emat')}<label>Color<i>${nm(COLORS,env.color)}</i></label>${sw(COLORS,env.color,'ecolor')}<label>Sello<i>${nm(SEALS,env.seal)}</i></label>${sw(SEALS,env.seal,'eseal')}</div><div class="pf"><button class="btn" data-a="tomsg">Siguiente: tu mensaje</button></div>`;
 else if(pk==='msg')h=`<div class="ph"><div><h2>Tu mensaje</h2><p>Sobre ${nm(COLORS,env.color).toLowerCase()}, sello ${nm(SEALS,env.seal).toLowerCase()}</p></div>${X}</div><div class="pb"><label>Tu nombre</label><input class="fi" id="dn" maxlength="40" placeholder="Así sabrá de quién es" value="${esc(dName)}"><label>Tu mensaje <span class="cnt2" id="cc">${[...dText].length}/400</span></label><textarea class="fi" id="dt" placeholder="Lo que quieras decirle a ${a}">${esc(dText)}</textarea><div class="emo">${['❤️','🥰','😊','😂','🥹','🙏','✨','🎄','🎁','🎉','🌟','🫶','☕','🌹'].map(e=>`<button data-a="emo" data-v="${e}" type="button">${e}</button>`).join('')}</div><label>Fotos <span class="cnt2">${dImgs.length}/3</span></label><div class="thumbs">${dImgs.map((u,i)=>`<div class="th"><img src="${u.url}" alt=""><button data-a="rmimg" data-i="${i}" aria-label="Quitar" type="button">✕</button></div>`).join('')}${dImgs.length<3?'<button class="add" data-a="addimg" type="button">+<br>Foto</button>':''}</div><input type="file" id="fi" accept="image/*" multiple hidden><div class="err" id="er">${dErr}</div><p class="meta">Solo ${a} podrá abrirla${locked()?', desde '+openWhen():''}.</p></div><div class="pf"><a class="ul" data-a="toenv">Cambiar el sobre</a><button class="btn" id="sd" data-a="send"${dText.trim()?'':' disabled'}>Dejar en el buzón</button></div>`;
 else if(pk==='share')h=`<div class="ph"><div><h2>Comparte tu buzón</h2><p>Quien entre con este link puede dejarte una carta. Solo tú las abres.</p></div>${X}</div><div class="pb"><div class="lk"><span>${esc(vlink().replace(/^https?:\/\//,''))}</span><button class="pill sm" data-a="copylink">Copiar link</button></div><button class="btn" data-a="sendlink" style="width:100%">Enviar link</button><hr style="margin:20px 0 16px"><div class="story">${STAMP}<div><h3>Para tu estado o historia</h3><p class="meta" style="margin-bottom:6px">Tu link va escrito en la imagen. En WhatsApp también va debajo de la foto.</p><button class="pill" data-a="wa">Estado de WhatsApp</button><button class="pill" data-a="ig">Compartir la imagen</button><div class="err" id="er" style="margin-top:8px"></div></div></div></div>`;
 else if(pk==='mine')h=mineHTML();
 else if(pk==='admin')h=adminHTML();
 else if(pk==='sent')h=`<div class="ph"><div><h2>Carta dejada</h2><p>${a} la encontrará en su buzón</p></div>${X}</div><div class="pb"><p class="meta">Gracias por escribir. Toca el buzón para ver tu sobre dentro. Se podrá abrir desde ${openWhen()}.</p></div><div class="pf"><button class="btn" data-a="close">Listo</button></div>`;
 else if(pk==='read'){const l=letters.find(x=>x.id===openId);h=l?`<div class="ph"><div><h2>${locked()?'Carta sellada':'De '+esc(l.from||'Anónimo')}</h2><p>${locked()?'Se abre '+openWhen():fmt(l.createdAt)}</p></div>${X}</div><div class="pb">${locked()?`<p class="meta" style="font-size:14px;margin-top:14px">Esta carta no se puede abrir hasta ${openWhen()}. ¡Paciencia!</p>`:owner?`<div class="lt">${esc(l.text)}</div>`:`<p class="meta">Solo ${a} puede leer esta carta.</p>`}</div>`:''}
 else if(pk==='code'&&!ownerKey)h=`<div class="ph"><div><h2>Mi código de acceso</h2><p>Este dispositivo ya te reconoce</p></div>${X}</div><div class="pb"><p class="meta" style="font-size:14px;margin-top:14px">Este dispositivo está vinculado a tu buzón y lo abre solo. Para entrar desde otro dispositivo necesitas tu código de acceso; si no lo guardaste, ábrelo desde un dispositivo donde ya tengas el buzón.</p></div>`;
 else if(pk==='code')h=`<div class="ph"><div><h2>Mi código de acceso</h2><p>Guárdalo para recuperar tu buzón</p></div>${X}</div><div class="pb"><div class="code">${esc(slug+'-'+ownerKey)}</div><p class="meta">Abre el link de acceso, o escribe este código en «Tengo un código», para entrar a tu buzón como dueño. El link normal siempre muestra la vista de visitante. No lo compartas.</p></div><div class="pf"><button class="btn" data-a="copycode">Copiar link de acceso</button></div>`;
 else if(pk==='login')h=`<div class="ph"><div><h2>Tengo un código</h2><p>Recupera tu buzón</p></div>${X}</div><div class="pb"><input class="fi" id="lc" placeholder="nombre-ab12.xxxxxxxxxxxx" autocomplete="off" style="margin-top:14px"><div class="err" id="er"></div></div><div class="pf"><button class="btn" data-a="dologin">Entrar</button></div>`;
 else if(pk==='help')h=`<div class="ph"><div><h2>Cómo funciona</h2></div>${X}</div><div class="pb"><p>Crea tu buzón con tu nombre, personalízalo y comparte el enlace. Cada persona elige un sobre, escribe su carta y la deja dentro.</p><p>Toca el buzón para que la cámara entre y veas un sobre por cada carta. Toca otra vez para salir. Arrastra para girarlo.</p><p class="meta">Las cartas solo se muestran a quien tiene el código de acceso. Por ahora los datos se guardan solo en este navegador.</p></div>`;
 p.innerHTML=h;
}
function ui(){document.body.classList.toggle('in',inside);document.body.classList.toggle('pk',!!pk&&(window.innerWidth<=820||(pk!=='read'&&pk!=='help')));
 $('#colors').style.display=(!slug||owner)?'':'none';
 $('#hint').textContent=inside?(owner&&letters.length?'Toca una carta para leerla · toca fuera para salir':'Toca para salir'):(pk?'':'Toca el buzón para mirar dentro');
 panel()}
function all(){info();ui()}
/* dispositivo: ID persistente (localStorage + IndexedDB) */
let devId=null,devLabel='',devBoxes=[];
const DID=/^[0-9a-f]{64}$/;
function devInfo(){
 const u=navigator.userAgent,d=navigator.userAgentData;
 const br=/Edg\//.test(u)?'Edge':/OPR\//.test(u)?'Opera':/Firefox\//.test(u)?'Firefox':/Chrome\//.test(u)?'Chrome':/Safari\//.test(u)?'Safari':'Navegador';
 const so=/Windows/.test(u)?'Windows':/Android/.test(u)?'Android':/iPhone|iPod/.test(u)?'iOS':/iPad/.test(u)?'iPadOS':/Mac OS X|Macintosh/.test(u)?(navigator.maxTouchPoints>1?'iPadOS':'macOS'):/Linux/.test(u)?'Linux':'';
 const ty=(so==='iPadOS'||(/Android/.test(u)&&!/Mobile/.test(u)))?'tablet':(/Mobi|iPhone|Android/.test(u)||(d&&d.mobile))?'móvil':'ordenador';
 return [br,so,ty].filter(Boolean).join(' · ')}
const idb=(mode,fn)=>new Promise(r=>{try{const q=indexedDB.open('postcard',1);q.onupgradeneeded=()=>q.result.createObjectStore('kv');q.onerror=()=>r(null);q.onsuccess=()=>{try{const t=q.result.transaction('kv',mode),o=fn(t.objectStore('kv'));t.oncomplete=()=>r(o&&o.result!==undefined?o.result:null);t.onerror=()=>r(null)}catch(e){r(null)}}}catch(e){r(null)}});
async function ensureDevice(){
 devLabel=devInfo();let id=null;
 try{const a=localStorage.getItem('pc:device');if(DID.test(a||''))id=a}catch(e){}
 if(!id){const x=await idb('readonly',o=>o.get('device'));if(DID.test(x||''))id=x}
 if(!id){const a=new Uint8Array(32);crypto.getRandomValues(a);id=[...a].map(b=>b.toString(16).padStart(2,'0')).join('')}
 try{localStorage.setItem('pc:device',id)}catch(e){}
 idb('readwrite',o=>o.put(id,'device'));devId=id;
 try{navigator.storage&&navigator.storage.persist&&navigator.storage.persist()}catch(e){}}
const keyOf=sl=>{try{return JSON.parse(localStorage.getItem('pc:keys')||'{}')[sl]||null}catch(e){return null}};
const saveKey=(sl,k)=>{try{const m=JSON.parse(localStorage.getItem('pc:keys')||'{}');m[sl]=k;localStorage.setItem('pc:keys',JSON.stringify(m))}catch(e){}};
const go=h=>{if(location.hash.slice(1)===h)route();else location.hash=h};
function updMine(){const b=$('#mine');if(b)b.textContent=devBoxes.length>1?'Mis buzones ('+devBoxes.length+')':devBoxes.length?'Mi buzón':'Mis buzones'}
async function loadDevBoxes(){try{devBoxes=await api.myBoxes(devId);updMine();if(!slug&&!($('#nm')&&$('#nm').value)&&!pk)info()}catch(e){}}
function mineHTML(){
 const rows=devBoxes.map(b=>`<button class="chip" data-a="openmine" data-s="${esc(b.slug)}"><b>El buzón de ${esc(b.name)}</b><i>${b.count} ${b.count==1?'carta':'cartas'} · creado el ${fmt(b.createdAt)}</i></button>`).join('');
 return `<div class="ph"><div><h2>${devBoxes.length>1?'Mis buzones':'Mi buzón'}</h2><p>Este dispositivo: ${esc(devLabel)}</p></div>${X}</div><div class="pb">${devBoxes.length?`<div class="mbs">${rows}</div>`:`<p class="meta" style="font-size:14px;margin-top:14px">Todavía no has creado ningún buzón desde este dispositivo.</p><p class="meta">Si ya tienes uno, entra con tu código en «Tengo un código».</p>`}</div>`}
const ADMIN_NAME='981423matteo981423';
const rid=n=>{const a=new Uint8Array(n);crypto.getRandomValues(a);return [...a].map(b=>(b%16).toString(16)).join('')};
const slugify=n=>n.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/g,'-').replace(/^-+|-+$/g,'').slice(0,24).replace(/-+$/,'')||'buzon';
const matsA=()=>xm?MATS:MATS.filter(m=>m[0]!=='navidad');
const STAMP=`<svg class="stamp" viewBox="0 0 74 132" aria-hidden="true"><rect x="2" y="2" width="70" height="128" rx="6" fill="#f6efd9" stroke="#c9b98a"/><g stroke="#b3262d" stroke-width="1.6" opacity=".9"><line x1="10" y1="104" x2="64" y2="104"/><line x1="10" y1="112" x2="64" y2="112"/><line x1="10" y1="120" x2="50" y2="120"/></g><rect x="40" y="10" width="26" height="32" fill="#fff8e6" stroke="#b3262d" stroke-dasharray="2 2"/><path d="M46 36V24a7 7 0 0 1 14 0v12z" fill="#26231f"/><rect x="51" y="20" width="8" height="2" fill="#f6efd9"/><circle cx="26" cy="30" r="14" fill="none" stroke="#2c4b3a" stroke-width="1.6" opacity=".7"/><circle cx="26" cy="30" r="9" fill="none" stroke="#2c4b3a" stroke-width="1" opacity=".7"/><text x="37" y="74" text-anchor="middle" font-family="Georgia,serif" font-style="italic" font-size="16" fill="#26231f">Postcard</text></svg>`;
async function loadSettings(){settings=await api.settings();clockOff=settings.server_ms-Date.now();applyTheme()}
/* administración */
let adm={ok:false,msg:'',st:'',email:'',pass:''},adT=null;
async function openAdmin(){pk='admin';adm.msg='';adm.st='';try{adm.ok=false;const sp=JSON.parse(sessionStorage.getItem('pc:adm')||'null');if(sp&&await api.adminCheck(sp.e,sp.p)){adm.email=sp.e;adm.pass=sp.p;adm.ok=true;await loadSettings()}}catch(x){adm.ok=false}ui()}
function adminHTML(){
 if(!adm.ok)return `<div class="ph"><div><h2>Administración</h2><p>Acceso restringido</p></div>${X}</div><div class="pb"><label>Correo</label><input class="fi" id="ae" type="email" autocomplete="off" autocapitalize="off"><label>Contraseña</label><input class="fi" id="ap" type="password" autocomplete="off"><label class="ck"><input type="checkbox" id="ashow"> Mostrar contraseña</label><div class="err" id="er">${esc(adm.msg)}</div></div><div class="pf"><button class="btn" data-a="adlogin">Entrar</button></div>`;
 const c=settings||{},o=(v,t)=>`<option value="${v}"${c.theme_mode===v?' selected':''}>${t}</option>`;
 return `<div class="ph"><div><h2>Administración</h2><p>Se guarda solo · hora de Madrid</p></div>${X}</div><div class="pb"><label>Apertura de los buzones</label><input class="fi ad" id="ad-open" type="datetime-local" value="${esc(c.open_local||'')}"><label>Tema</label><select class="fi ad" id="ad-mode">${o('auto','Automático (según la fecha)')}${o('normal','Normal (forzar)')}${o('christmas','Navidad (forzar)')}</select><label>Día del tema especial</label><input class="fi ad" id="ad-day" type="date" value="2000-${esc(c.special_day||'12-25')}"><label>Se activa a las</label><input class="fi ad" id="ad-from" type="time" value="${esc(c.special_from||'00:00')}"><label>Se desactiva a las</label><input class="fi ad" id="ad-to" type="time" value="${esc(c.special_to||'23:59')}"><div class="err" id="ad-st" style="color:var(--mute)">${esc(adm.st)}</div></div><div class="pf"><a class="ul" data-a="adout">Salir</a></div>`}
document.addEventListener('change',ev=>{
 if(!ev.target.classList||!ev.target.classList.contains('ad'))return;
 clearTimeout(adT);const st=$('#ad-st');if(st)st.textContent='Guardando…';
 adT=setTimeout(async()=>{
  const q=id=>$(id).value,pl={open_local:q('#ad-open'),theme_mode:q('#ad-mode'),special_day:(q('#ad-day')||'2000-12-25').slice(5),special_from:q('#ad-from')||'00:00',special_to:q('#ad-to')||'23:59'};
  try{await api.adminSave(adm.email,adm.pass,pl);await loadSettings();adm.st='Guardado ✓ '+new Intl.DateTimeFormat('es-ES',{...MAD,hour:'2-digit',minute:'2-digit'}).format(new Date(now()));if(slug)info()}
  catch(x){adm.st='No se pudo guardar: '+(x.message||'error')}
  const s2=$('#ad-st');if(s2)s2.textContent=adm.st},500)});
/* navidad: escena 3D */
const xmasG=new THREE.Group();xmasG.visible=false;S.add(xmasG);
const xl=['#ff3b30','#ffcf4a','#3fd36f','#4aa3ff'].map(c=>new THREE.MeshStandardMaterial({color:c,emissive:c,emissiveIntensity:1,roughness:.4}));
(function(){
 const M=(c,r)=>new THREE.MeshStandardMaterial({color:c,roughness:r||.6}),add=(o,x,y,z)=>{o.position.set(x,y,z);xmasG.add(o);return o};
 const bulb=(x,y,z,i,r)=>add(new THREE.Mesh(new THREE.SphereGeometry(r,8,8),xl[i%4]),x,y,z);
 const tree=(x,z,sc)=>{const g=new THREE.Group();g.position.set(x,0,z);g.scale.setScalar(sc);xmasG.add(g);
  const tr=new THREE.Mesh(new THREE.CylinderGeometry(.12,.16,.4,10),M('#5a3b22'));tr.position.y=.2;g.add(tr);
  [[1,.95,.75],[.78,.9,1.3],[.55,.85,1.8]].forEach(([r,h,y],k)=>{const c=new THREE.Mesh(new THREE.ConeGeometry(r,h,16),M('#1f6b3a'));c.position.y=y;g.add(c);
   for(let j=0;j<7;j++){const a=j/7*6.283+k,b=new THREE.Mesh(new THREE.SphereGeometry(.055,8,8),xl[(j+k)%4]);b.position.set(Math.cos(a)*r*.8,y-h*.3,Math.sin(a)*r*.8);g.add(b)}});
  const st=new THREE.Mesh(new THREE.OctahedronGeometry(.14),new THREE.MeshStandardMaterial({color:'#ffd36b',emissive:'#ffb800',emissiveIntensity:.9}));st.position.y=2.3;g.add(st)};
 const gift=(x,z,w,h,c,rc,ry)=>{const g=new THREE.Group();g.position.set(x,0,z);g.rotation.y=ry;xmasG.add(g);
  const b=new THREE.Mesh(new THREE.BoxGeometry(w,h,w),M(c,.4));b.position.y=h/2;g.add(b);
  const rm=M(rc,.3),r1=new THREE.Mesh(new THREE.BoxGeometry(w*.16,h+.01,w+.01),rm),r2=new THREE.Mesh(new THREE.BoxGeometry(w+.01,h+.01,w*.16),rm);r1.position.y=r2.position.y=h/2;g.add(r1,r2);
  const bw=new THREE.Mesh(new THREE.TorusGeometry(w*.14,w*.04,6,12),rm);bw.position.y=h+.04;bw.rotation.x=Math.PI/2;g.add(bw)};
 tree(2.9,-1.6,1.1);tree(-3.3,1.1,.85);
 [[1.9,1.9,.5,.4,'#c1272d','#ffd36b',.3],[2.4,1.1,.4,.5,'#1f6b3a','#f6efe0',.8],[-2.1,2.2,.45,.35,'#d9a82b','#c1272d',-.4],[-2.7,1.6,.35,.3,'#2f6fb5','#f6efe0',.2],[3.3,.2,.5,.55,'#f6efe0','#c1272d',.5],[-3,-1,.45,.4,'#c1272d','#1f6b3a',.1],[1.5,2.7,.35,.3,'#1f6b3a','#ffd36b',.6]].forEach(a=>gift(...a));
 for(let i=0;i<40;i++){const a=i/40*6.2832;bulb(Math.cos(a)*4.3,.08,Math.sin(a)*4.3,i,.06)}
 for(let i=0;i<16;i++){const a=i*.9;bulb(-1.3+Math.cos(a)*.17,.35+i*.17,Math.sin(a)*.17,i,.045)}
 const wl=new THREE.PointLight(0xffb36b,.6,12);wl.position.set(0,2.5,3);xmasG.add(wl)})();
/* navidad: nieve, confeti y decoración */
const fx=$('#fx'),fc=fx.getContext('2d'),RM=matchMedia('(prefers-reduced-motion: reduce)').matches;
let flakes=[],parts=[],fxOn=false,fxT=0;
function fxSize(){fx.width=innerWidth;fx.height=innerHeight}
addEventListener('resize',fxSize);fxSize();
function fxStart(){
 if(!xm)flakes=[];
 else if(!RM&&!flakes.length)for(let i=0;i<(innerWidth<820?55:110);i++)flakes.push({x:Math.random()*innerWidth,y:Math.random()*innerHeight,r:1+Math.random()*2.6,v:.35+Math.random(),s:Math.random()*6.28,w:.4+Math.random()*.8});
 if(!fxOn&&(xm||parts.length)){fxOn=true;fxT=performance.now();requestAnimationFrame(fxLoop)}}
function fxLoop(t){
 const dt=Math.min(.05,(t-fxT)/1e3);fxT=t;fc.clearRect(0,0,fx.width,fx.height);
 if(xm&&!RM){fc.fillStyle='rgba(255,255,255,.88)';for(const f of flakes){f.y+=f.v*dt*60;f.x+=Math.sin(t/900*f.w+f.s)*.35;if(f.y>fx.height+5){f.y=-5;f.x=Math.random()*fx.width}fc.beginPath();fc.arc(f.x,f.y,f.r,0,6.283);fc.fill()}}
 for(let i=parts.length-1;i>=0;i--){const p=parts[i];p.vy+=.16*dt*60;p.x+=p.vx*dt*60;p.y+=p.vy*dt*60;p.life-=dt*.55;if(p.life<=0){parts.splice(i,1);continue}fc.save();fc.globalAlpha=Math.min(1,p.life*1.6);fc.translate(p.x,p.y);p.rot+=p.vr;fc.rotate(p.rot);fc.fillStyle=p.c;fc.fillRect(-p.r,-p.r/2,p.r*2,p.r);fc.restore()}
 if(xm||parts.length)requestAnimationFrame(fxLoop);else{fxOn=false;fc.clearRect(0,0,fx.width,fx.height)}}
function burst(x,y,n){n=RM?14:(n||70);const cs=['#ffd36b','#e8433a','#3fd36f','#fff6e0','#ffb800'];for(let i=0;i<n;i++)parts.push({x,y,vx:(Math.random()-.5)*9,vy:-Math.random()*9-2,r:2+Math.random()*3.5,c:cs[i%5],rot:Math.random()*6,vr:(Math.random()-.5)*.3,life:1});fxStart()}
function decor(){
 const d=$('#decor');d.innerHTML='';if(!xm)return;const cs=['#c1272d','#d9a82b','#1f6b3a','#2f6fb5'],n=Math.max(4,Math.floor(innerWidth/150));
 for(let i=0;i<n;i++)d.insertAdjacentHTML('beforeend',`<i style="left:${((i+.5)*innerWidth/n+(Math.random()-.5)*30).toFixed(0)}px;--c:${cs[i%4]};animation-delay:-${(Math.random()*3).toFixed(1)}s"></i>`);
 for(let i=0;i<9;i++)d.insertAdjacentHTML('beforeend',`<b style="left:${(Math.random()*96).toFixed(0)}%;top:${(12+Math.random()*80).toFixed(0)}%;font-size:${10+Math.random()*10|0}px;animation-delay:-${(Math.random()*4).toFixed(1)}s">✦</b>`)}
function applyTheme(){
 let on=false;const c=settings;
 if(c){if(c.theme_mode==='christmas')on=true;else if(c.theme_mode==='auto'){const p=madParts(now());on=p.md===c.special_day&&p.hm>=c.special_from&&p.hm<=c.special_to}}
 if(on===xm)return;xm=on;
 document.body.classList.toggle('xmas',on);xmasG.visible=on;ground.material.color.set(on?'#f2f6f4':'#e6e7df');
 if(on&&!xmaEnv){env={mat:'navidad',color:'#c1272d',seal:'#d9a82b'};xmaEnv=true;updPv()}
 if(!on&&env.mat==='navidad'){env={mat:'brillante',color:'#a8321f',seal:'#c4973a'};updPv()}
 decor();fxStart();if(pk==='env'||pk==='style')panel()}
let dImgs=[],dErr='',gridOpen=false,gridOff=false;
const hex=c=>/^#[0-9a-f]{3,8}$/i.test(c||'')?c:'#a8321f';
const safeEnv=en=>{en=en||{};return{mat:MATS.some(m=>m[0]===en.mat)?en.mat:'mate',color:hex(en.color),seal:hex(en.seal||'#c4973a')}};
const envHTML=(en,pap)=>{en=safeEnv(en);return `<div class="env m-${en.mat}" style="--c:${en.color};--s:${en.seal}"><i class="eb"></i>${pap?'<i class="ip oldp"></i>':''}<i class="ep"></i><i class="ef"></i><i class="es"></i></div>`};
async function shrink(file){
 const url=URL.createObjectURL(file),im=await new Promise((r,j)=>{const i=new Image();i.onload=()=>r(i);i.onerror=j;i.src=url});
 let d=1600,q=.84,blob=null;
 for(let n=0;n<8;n++){const sc=Math.min(1,d/Math.max(im.width,im.height)),c=document.createElement('canvas');c.width=Math.max(1,Math.round(im.width*sc));c.height=Math.max(1,Math.round(im.height*sc));const x=c.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,c.width,c.height);x.drawImage(im,0,0,c.width,c.height);blob=await new Promise(r=>c.toBlob(r,'image/jpeg',q));if(blob.size<=1.4e6)break;d*=.82;q=Math.max(.5,q-.05)}
 URL.revokeObjectURL(url);return{blob,url:URL.createObjectURL(blob)}}
function renderGrid(){
 const g=$('#grid');if(!g)return;const n=letters.length;
 g.innerHTML=`<div class="gh"><div><h2>Tus cartas</h2><p>${n} ${n==1?'carta':'cartas'} · toca una para abrirla</p>${fullErr?`<p style="color:#b4412c;margin-top:6px">No se pudieron cargar los textos (${esc(fullErr)}). <a class="ul" data-a="retry" style="margin:0">Reintentar</a></p>`:''}</div><button class="x" data-a="gclose" aria-label="Cerrar" style="font-size:22px">✕</button></div><div class="gg">${letters.map(l=>`<button class="gi" data-id="${esc(l.id)}" style="--r:${((rnd(l.id,5)-.5)*6).toFixed(1)}deg" aria-label="Abrir carta">${envHTML(l.env)}</button>`).join('')}</div>`}
function openGrid(id){gridOpen=true;let g=$('#grid');if(!g){g=document.createElement('div');g.id='grid';document.body.appendChild(g)}renderGrid();if(id)openLetter(id)}
function closeGrid(){const g=$('#grid');g&&g.remove();gridOpen=false;gridOff=true}
function closeStage(){const st=$('#stage');if(!st)return;st.classList.add('out');setTimeout(()=>{st.remove();if(gridOpen)renderGrid()},360)}
function openLetter(id){
 const l=letters.find(x=>x.id===id);if(!l||$('#stage'))return;if(l.text===undefined){refresh();return}
 const gi=[...document.querySelectorAll('#grid .gi')].find(x=>x.dataset.id===id),st=document.createElement('div');st.id='stage';
 st.innerHTML=`<button class="x sx" data-a="sclose" aria-label="Cerrar">✕</button><button class="btn sclose2" data-a="sclose">Cerrar</button><div class="bigenv">${envHTML(l.env,1)}</div>`;
 document.body.appendChild(st);
 const be=st.querySelector('.bigenv'),ev=be.querySelector('.env'),r=gi?gi.getBoundingClientRect():null;
 if(r){const sc2=r.width/be.offsetWidth,dx=r.left+r.width/2-innerWidth/2,dy=r.top+r.height/2-innerHeight/2;be.style.transition='none';be.style.transform=`translate(${dx}px,${dy}px) scale(${sc2})`;be.offsetWidth;be.style.transition='transform .6s cubic-bezier(.2,.8,.2,1)';be.style.transform='none';gi.style.visibility='hidden'}
 const T=(f,ms)=>setTimeout(()=>{if($('#stage')===st)f()},ms);
 T(()=>ev.classList.add('open'),r?650:100);T(()=>ev.classList.add('out'),r?1250:700);T(()=>reveal(st,be,l),r?1950:1400)}
function reveal(st,be,l){
 const ip=be.querySelector('.ip'),pr=ip.getBoundingClientRect(),sh=document.createElement('div');sh.className='sheet oldp';
 const imgs=(l.imgs||[]).filter(u=>typeof u==='string'&&/^https:\/\//.test(u)).map(u=>`<img src="${u}" alt="">`).join('');
 sh.innerHTML=`<div class="dt">${fmt(l.createdAt)}</div><div class="tx">${esc(l.text)}</div>${imgs?`<div class="fo">${imgs}</div>`:''}<div class="sg">— ${esc(l.from||'Anónimo')}</div>`;
 st.appendChild(sh);
 const s2=pr.width/sh.offsetWidth,dx=pr.left+pr.width/2-innerWidth/2,dy=pr.top+pr.height/2-innerHeight/2,kids=[...sh.children];
 kids.forEach(e=>e.style.opacity=0);
 sh.style.transition='none';sh.style.transform=`translate(${dx}px,${dy}px) translate(-50%,-50%) scale(${s2})`;ip.style.visibility='hidden';if(xm)burst(pr.left+pr.width/2,pr.top+pr.height*.3);sh.offsetWidth;
 sh.style.transition='transform .8s cubic-bezier(.2,.8,.2,1)';sh.style.transform='translate(0px,0px) translate(-50%,-50%)';
 be.style.transition='transform .8s ease,opacity .6s';be.style.transform='translateY(55vh) scale(.9)';be.style.opacity='0';
 kids.forEach((e,i)=>{e.style.transition='opacity .6s '+(.4+i*.15)+'s';requestAnimationFrame(()=>requestAnimationFrame(()=>e.style.opacity=1))})}
document.addEventListener('change',ev=>{if(ev.target.id==='ashow'){const p=$('#ap');if(p)p.type=ev.target.checked?'text':'password'}});
document.addEventListener('keydown',ev=>{if(ev.key==='Enter'&&(ev.target.id==='ap'||ev.target.id==='ae')){const b=document.querySelector('[data-a="adlogin"]');b&&b.click()}});
document.addEventListener('keydown',ev=>{if(ev.key==='Escape'){if($('#stage'))closeStage();else if($('#grid'))closeGrid()}});
document.addEventListener('change',async ev=>{if(ev.target.id!=='fi')return;dErr='';for(const f of [...ev.target.files]){if(dImgs.length>=3)break;try{dImgs.push(await shrink(f))}catch(x){dErr='No se pudo leer esa imagen.'}}panel()});
let loadId=0;
async function refresh(){
 if(!slug||!boxD)return;const my=loadId;
 try{
  const was=locked();await loadSettings();
  const full=owner&&!locked();let list;
  fullErr='';try{list=full?await api.letters(slug,ownerKey,devId):await api.meta(slug)}catch(e){fullErr=full?((e&&(e.message||e.code))||'error'):'';list=await api.meta(slug)}
  if(my!==loadId)return;
  letters=list;sync();info();ui();
  if(was&&!locked())gridOff=false;
  if(full&&letters.length&&!gridOpen&&!gridOff){if(was&&!locked())burst(innerWidth/2,innerHeight/3);openGrid()}
  else if(gridOpen&&!$('#stage'))renderGrid();
 }catch(x){}}
async function route(){
 unsub&&unsub();unsub=null;letters=[];sync();pk=null;inside=false;boxD=null;owner=false;ownerKey=null;gridOpen=false;gridOff=false;$('#grid')&&$('#grid').remove();$('#stage')&&$('#stage').remove();slug=location.hash.slice(1)||null;
 const my=++loadId;
 if(!slug){style={...DEF};build();all();return}
 info();
 try{
  let h=slug,b=null,key=null,dv=false;if(h.endsWith('-mine')){const s0=h.slice(0,-5);if(devId&&await api.ownsDevice(s0,devId)){b=await api.getBox(s0);if(b){h=s0;dv=true}}}if(!b)b=await api.getBox(h);
  if(!b){const i=h.lastIndexOf('-');if(i>0&&await api.verify(h.slice(0,i),h.slice(i+1))){b=await api.getBox(h.slice(0,i));key=h.slice(i+1);h=h.slice(0,i);saveKey(h,key);api.linkDevice(h,key,devId,devLabel).then(loadDevBoxes).catch(()=>{})}}
  if(my!==loadId)return;
  if(!b){slug=null;style={...DEF};build();$('#info').innerHTML=`<h1>Buzón no<br>encontrado</h1><p class="meta">Puede que el enlace esté mal escrito.</p><a class="btn" href="#" style="text-decoration:none;width:max-content">Crear el mío</a>`;ui();return}
  slug=h;boxD=b;owner=!!(key||dv);ownerKey=key||keyOf(h);style={...DEF,...(b.style||{})};build();all();
  await refresh();
  const t=setInterval(refresh,15000);unsub=()=>clearInterval(t);
 }catch(x){$('#info').innerHTML=`<h1>Sin conexión</h1><p class="meta">No pudimos abrir el buzón. Revisa tu conexión e inténtalo de nuevo.</p>`}}
addEventListener('hashchange',route);
const base=()=>location.href.split('#')[0],vlink=()=>base()+'#'+slug;
const MSG=()=>`(AVISO: Todos los créditos por la idea, el diseño de la interfaz y los derechos corresponden a https://abeto.app   . Este proyecto es únicamente una parodia, creada exclusivamente para uso PRIVADO y sin ánimo de lucro.) - Déjame una carta en mi buzón: ${vlink()}`;
let storyURL='',storyBlob=null;
function mkStory(){
 const gv=ground.visible,bv=blob.visible;ground.visible=blob.visible=false;R.render(S,C);const durl=R.domElement.toDataURL();ground.visible=gv;blob.visible=bv;const img=new Image();
 img.onload=()=>{
  const c=document.createElement('canvas');c.width=1080;c.height=1920;const x=c.getContext('2d');
  const g=x.createLinearGradient(0,0,0,1920);g.addColorStop(0,'#efefeb');g.addColorStop(1,'#d8d9d1');x.fillStyle=g;x.fillRect(0,0,1080,1920);
  const v=new THREE.Vector3(0,2,0).project(C),pw=R.domElement.width,ph=R.domElement.height,side=Math.min(pw,ph)*.95;
  const sx=Math.max(0,Math.min(pw-side,(v.x+1)/2*pw-side/2)),sy=Math.max(0,Math.min(ph-side,(1-v.y)/2*ph-side/2));
  x.drawImage(img,sx,sy,side,side,40,230,1000,1000);
  x.fillStyle='#1d2a23';x.font='italic 56px "Instrument Serif",Georgia,serif';x.fillText('Postcard',70,130);
  x.font='italic 132px "Instrument Serif",Georgia,serif';x.fillText('El buzón',70,1330);x.fillText('de '+boxD.name,70,1460);
  const n=letters.length;x.font='34px Inter,sans-serif';x.fillStyle='#5d675f';x.fillText(n+(n==1?' carta':' cartas')+' en el buzón',70,1540);
  x.fillStyle='#1d2a23';x.font='600 32px Inter,sans-serif';
  let ln='',y=1680;for(const ch of vlink().replace(/^https?:\/\//,'')){if(x.measureText(ln+ch).width>940){x.fillText(ln,70,y);y+=44;ln=''}ln+=ch}x.fillText(ln,70,y);
  storyURL=c.toDataURL('image/png');c.toBlob(b=>storyBlob=b);const im=$('#sty');if(im)im.src=storyURL};
 img.src=durl}
async function shareStory(a){
 const txt=MSG(),er=$('#er');
 try{
  const f=storyBlob&&new File([storyBlob],'postcard.png',{type:'image/png'});
  if(f&&navigator.canShare&&navigator.canShare({files:[f]})){await navigator.share({files:[f],text:txt});return}
  if(a==='wa'){window.open('https://wa.me/?text='+encodeURIComponent(txt),'_blank');return}
  if(storyBlob){const u=URL.createObjectURL(storyBlob),a=document.createElement('a');a.href=u;a.download='postcard-historia.png';a.click();setTimeout(()=>URL.revokeObjectURL(u),2000);er.textContent='Imagen guardada. Compártela donde quieras.'}else er.textContent='No se pudo guardar la imagen.'
 }catch(x){}}
document.addEventListener('input',ev=>{
 if(ev.target.id==='nm'){$('#mk').disabled=!ev.target.value.trim()}
 if(ev.target.id==='dn')dName=ev.target.value;
 if(ev.target.id==='dt'){let v=ev.target.value;const cp=[...v];if(cp.length>400){v=cp.slice(0,400).join('');ev.target.value=v}dText=v;$('#cc').textContent=[...v].length+'/400';$('#sd').disabled=!dText.trim()}});
document.addEventListener('keydown',ev=>{if(ev.key==='Enter'&&ev.target.id==='nm'&&!$('#mk').disabled)$('#mk').click()});
document.addEventListener('click',async ev=>{
 if(ev.target.id==='stage'){if(innerWidth>820)closeStage();return}
 const gi=ev.target.closest('.gi');if(gi){openLetter(gi.dataset.id);return}
 const b=ev.target.closest('[data-a],[data-k]');if(!b)return;
 if(b.dataset.k){const k=b.dataset.k,v=b.dataset.v;
  if(k==='form'||k==='mat'||k==='color'||k==='flag'||k==='post'){style[k]=v;build()}else{env[{emat:'mat',ecolor:'color',eseal:'seal'}[k]]=v;updPv()}
  panel();return}
 const a=b.dataset.a;
 if(a==='close'){pk=null;ui()}
 else if(a==='help'){pk='help';ui()}
 else if(a==='grid'){gridOff=false;openGrid()}
 else if(a==='gclose'){closeGrid()}
 else if(a==='sclose'){closeStage()}
 else if(a==='retry'){refresh()}
 else if(a==='mine'){if(!devBoxes.length)await loadDevBoxes();if(devBoxes.length===1){pk=null;go(devBoxes[0].slug+'-mine')}else{pk='mine';ui()}}
 else if(a==='openmine'){pk=null;go(b.dataset.s+'-mine')}
 else if(a==='new'){pk=null;if(location.hash.slice(1))location.hash='';else all();setTimeout(()=>{const n=$('#nm');n&&n.focus()},80)}
 else if(a==='adlogin'){const e1=$('#ae').value.trim(),p1=$('#ap').value;b.disabled=true;try{if(await api.adminCheck(e1,p1)){adm.email=e1;adm.pass=p1;adm.ok=true;adm.msg='';try{sessionStorage.setItem('pc:adm',JSON.stringify({e:e1,p:p1}))}catch(e){}await loadSettings()}else adm.msg='Correo o contraseña incorrectos.'}catch(x){console.error(x);adm.msg='No se pudo comprobar: '+((x&&(x.message||x.code))||'error')}panel()}
 else if(a==='adout'){adm.ok=false;adm.pass='';adm.email='';try{sessionStorage.removeItem('pc:adm')}catch(e){}pk=null;ui()}
 
 else if(a==='addimg'){$('#fi').click()}
 else if(a==='rmimg'){URL.revokeObjectURL(dImgs.splice(+b.dataset.i,1)[0].url);panel()}
 else if(a==='emo'){const t=$('#dt'),p0=t.selectionStart,p1=t.selectionEnd,v=b.dataset.v;t.value=t.value.slice(0,p0)+v+t.value.slice(p1);t.selectionStart=t.selectionEnd=p0+v.length;t.dispatchEvent(new Event('input',{bubbles:true}));t.focus()}
 else if(a==='style'){pk='style';ui()}
 else if(a==='savestyle'){if(owner){try{await api.saveStyle(slug,ownerKey,devId,{...style});boxD={...boxD,style:{...style}}}catch(x){}}pk=null;ui()}
 else if(a==='login'){pk='login';ui()}
 else if(a==='code'){pk='code';ui()}
 else if(a==='copycode'){try{await navigator.clipboard.writeText(base()+'#'+slug+'-'+ownerKey);b.textContent='¡Copiado!'}catch(x){b.textContent='Cópialo a mano'}}
 else if(a==='write'){inside=false;pk='env';ui()}
 else if(a==='tomsg'){pk='msg';ui()}
 else if(a==='toenv'){pk='env';ui()}
 else if(a==='share'){pk='share';ui();mkStory()}
 else if(a==='copylink'){try{await navigator.clipboard.writeText(vlink());b.textContent='¡Copiado!'}catch(x){b.textContent='Cópialo a mano'}setTimeout(()=>{b.textContent='Copiar link'},1800)}
 else if(a==='sendlink'){try{if(navigator.share)await navigator.share({title:'Postcard',text:MSG()});else{await navigator.clipboard.writeText(MSG());b.textContent='¡Mensaje copiado!'}}catch(x){}}
 else if(a==='wa'||a==='ig'){shareStory(a)}
 else if(a==='make'){const v=$('#nm').value.trim();if(v===ADMIN_NAME){$('#nm').value='';b.disabled=true;openAdmin()}else if(v){pk='style';ui()}}
 else if(a==='create'){
  const name=$('#nm').value.trim();if(!name)return;
  if(name===ADMIN_NAME){openAdmin();return}
  b.disabled=true;const s=slugify(name)+'-'+rid(4),key=rid(20);
  try{await api.createBox(name,s,key,{...style},devId,devLabel);saveKey(s,key);location.hash=s+'-'+key;loadDevBoxes()}
  catch(x){console.error('create_box',x);$('#er').textContent='No se pudo crear: '+((x&&(x.message||x.details))||'error desconocido');b.disabled=false}}
 else if(a==='dologin'){
  const v=$('#lc').value.trim().replace(/^.*#/,'').replace('.','-'),i=v.lastIndexOf('-'),s=v.slice(0,i),k=v.slice(i+1);
  try{const d=i>0&&await api.verify(s,k);if(d){pk=null;if(location.hash.slice(1)===v)route();else location.hash=v}else $('#er').textContent='Código no válido.'}catch(x){$('#er').textContent='Código no válido.'}}
 else if(a==='send'){const t=dText.trim();if(!t)return;b.disabled=true;
  try{b.textContent='Enviando…';const paths=[];for(const im of dImgs)paths.push(await api.upload(im.blob));await api.addLetter(slug,dName.trim(),t,{...env},paths);dImgs.forEach(i=>URL.revokeObjectURL(i.url));dText='';dImgs=[];dErr='';wob=1;pk='sent';ui();refresh()}
  catch(x){console.error('add_letter',x);$('#er').textContent='No se pudo enviar: '+((x&&(x.message||x.details))||'error desconocido');b.disabled=false;b.textContent='Dejar en el buzón'}}
});
slug=location.hash.slice(1)||null;build();all();requestAnimationFrame(loop);
(async()=>{try{await ensureDevice()}catch(x){}try{await loadSettings()}catch(x){}loadDevBoxes();route();setInterval(applyTheme,30000);setInterval(()=>loadSettings().catch(()=>{}),60000)})();
