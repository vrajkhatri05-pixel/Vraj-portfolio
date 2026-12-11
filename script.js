/* A single camera journey. The drone is a procedural illustration, not a flight project. */
const sceneEl=document.querySelector('#scene'), root=document.documentElement, hero=document.querySelector('.journey'), progress=document.querySelector('.page-progress i'), stage=document.querySelector('#scene-stage');
const motion=matchMedia('(prefers-reduced-motion: reduce)');
const clamp=x=>Math.max(0,Math.min(1,x));
const smooth=(a,b,x)=>{const t=clamp((x-a)/(b-a));return t*t*(3-2*t)};
let p=0,visible=true,renderFrame=null,needs=true;
function readScroll(){
 const top=hero.getBoundingClientRect().top;
 p=motion.matches?(top < -hero.offsetHeight*.65 ? 1:0):clamp(-top/Math.max(1,hero.offsetHeight-innerHeight));

 root.style.setProperty('--intro-alpha',String(1-smooth(.08,.35,p)));

 root.style.setProperty('--chip-alpha',String(smooth(.38,.86,p)));
 root.style.setProperty('--drone-scale',String(1+p*2.5));

 stage.textContent=p<.25?'01 / THE SYSTEM':p<.55?'01 / INSIDE THE SYSTEM':'02 / THE CORE';
 progress.style.transform='scaleX('+clamp(scrollY/Math.max(1,document.documentElement.scrollHeight-innerHeight))+')';
 needs=true;requestDraw();
}
let scheduled=false;
function requestDraw(){if(!scheduled&&renderFrame){scheduled=true;requestAnimationFrame(t=>{scheduled=false;if(visible&&renderFrame)renderFrame(t)})}}
addEventListener('scroll',readScroll,{passive:true});addEventListener('resize',readScroll,{passive:true});motion.addEventListener?.('change',readScroll);readScroll();
document.addEventListener('visibilitychange',()=>{visible=!document.hidden;if(visible){needs=true;requestDraw()}});

/* Keep the navigation current independently of the WebGL renderer. */
const portfolioNav=document.querySelector('nav[aria-label="Main navigation"]');
const portfolioNavLinks=Array.from(portfolioNav.querySelectorAll('.links a[href^="#"], .contact-link[href^="#"]'));
const portfolioSections=Array.from(document.querySelectorAll('main section[id]'));
let navigationFrame=0;
function updateActiveNavigation(){
 navigationFrame=0;
 const marker=portfolioNav.getBoundingClientRect().bottom+45;
 let activeId='';
 for(const section of portfolioSections){
  if(section.getBoundingClientRect().top<=marker) activeId=section.id;
  else break;
 }
 if(portfolioSections.length && window.scrollY>0 && window.scrollY+window.innerHeight>=document.documentElement.scrollHeight-3) activeId=portfolioSections[portfolioSections.length-1].id;
 for(const link of portfolioNavLinks){
  const current=link.getAttribute('href')==='#'+activeId;
  if(current){if(link.getAttribute('aria-current')!=='location')link.setAttribute('aria-current','location');}
  else if(link.hasAttribute('aria-current'))link.removeAttribute('aria-current');
 }
}
function queueActiveNavigation(){if(!navigationFrame)navigationFrame=requestAnimationFrame(updateActiveNavigation);}
addEventListener('scroll',queueActiveNavigation,{passive:true});
addEventListener('resize',queueActiveNavigation,{passive:true});
addEventListener('hashchange',queueActiveNavigation);
addEventListener('pageshow',queueActiveNavigation);
document.fonts?.ready.then(queueActiveNavigation);
queueActiveNavigation();

try {
 const T=await import('https://cdn.jsdelivr.net/npm/three@0.160.1/build/three.module.js');
 const renderer=new T.WebGLRenderer({canvas:document.querySelector('#hardware'),antialias:true,alpha:false,powerPreference:'high-performance'});
 renderer.setPixelRatio(Math.min(devicePixelRatio,1.65));renderer.outputColorSpace=T.SRGBColorSpace;renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.05;
 const scene=new T.Scene();scene.background=new T.Color(0x10181d);scene.fog=new T.FogExp2(0x10181d,.025);
 const camera=new T.PerspectiveCamera(39,1,.008,70);
 scene.add(new T.HemisphereLight(0xe6edf4,0x303035,1.25));
 // Studio reflection map: broad softboxes reflected in the model's metallic surfaces.
 const envCanvas=document.createElement('canvas');envCanvas.width=1024;envCanvas.height=512;
 const ec=envCanvas.getContext('2d');
 const sky=ec.createLinearGradient(0,0,0,512);sky.addColorStop(0,'#65717d');sky.addColorStop(.42,'#2a3037');sky.addColorStop(.65,'#15181c');sky.addColorStop(1,'#353432');ec.fillStyle=sky;ec.fillRect(0,0,1024,512);
 function softbox(x,y,w,h,color){ec.save();ec.shadowColor=color;ec.shadowBlur=35;ec.fillStyle=color;ec.fillRect(x,y,w,h);ec.restore()}
 softbox(105,95,270,55,'#e6ecf3');softbox(610,125,145,105,'#b3c5d7');softbox(850,180,66,95,'#f0cb9b');
 const envTexture=new T.CanvasTexture(envCanvas);envTexture.colorSpace=T.SRGBColorSpace;envTexture.mapping=T.EquirectangularReflectionMapping;
 const pmrem=new T.PMREMGenerator(renderer);const studioEnv=pmrem.fromEquirectangular(envTexture);scene.environment=studioEnv.texture;envTexture.dispose();pmrem.dispose();
 function light(color,intensity,x,y,z){const l=new T.DirectionalLight(color,intensity);l.position.set(x,y,z);scene.add(l)}
 light(0xe9eef7,2.7,-3,6,4);light(0xc2d4df,2.4,5,3,-4);light(0xe8c3a0,1.05,-5,1,1);light(0xa6bac7,.65,0,-1,5);
 const mat=(color,metalness=.25,roughness=.48)=>new T.MeshStandardMaterial({color,metalness,roughness});
 const graphite=new T.MeshPhysicalMaterial({color:0x565b62,metalness:.42,roughness:.40,clearcoat:.18,clearcoatRoughness:.33}), dark=mat(0x25292d,.22,.57), rubber=mat(0x121619,.06,.82), silver=mat(0x969da4,.76,.32), gold=mat(0xb58b55,.72,.38), pcb=mat(0x263b35,.18,.58), black=mat(0x15191b,.36,.42), silicon=mat(0x383b3d,.56,.51);
 const led=new T.MeshStandardMaterial({color:0xc6e6ac,emissive:0x83bc63,emissiveIntensity:1.0,metalness:.2,roughness:.35});
 const glass=new T.MeshPhysicalMaterial({color:0x15382f,metalness:.48,roughness:.10,clearcoat:1,clearcoatRoughness:.055});
 const drone=new T.Group();scene.add(drone);
 const noseBlack=mat(0x181d21,.25,.46), armMetal=mat(0x34393e,.30,.51), satin=mat(0x767d84,.52,.42);
 const amberTip=mat(0xc08b59,.36,.49);
 function mesh(g,m,parent,x=0,y=0,z=0){const o=new T.Mesh(g,m);o.position.set(x,y,z);parent.add(o);return o}
 function box(parent,m,w,h,d,x=0,y=0,z=0){return mesh(new T.BoxGeometry(w,h,d),m,parent,x,y,z)}
 function cylinder(parent,m,r1,r2,h,x=0,y=0,z=0,n=36){return mesh(new T.CylinderGeometry(r1,r2,h,n),m,parent,x,y,z)}
 function plate(parent,m,points,depth,y=0,bevel=.025){
   const s=new T.Shape();points.forEach(([x,z],i)=>i?s.lineTo(x,-z):s.moveTo(x,-z));s.closePath();
   const g=new T.ExtrudeGeometry(s,{depth,bevelEnabled:bevel>0,bevelSize:bevel,bevelThickness:bevel,bevelSegments:2,steps:1,curveSegments:1});
   g.rotateX(-Math.PI/2);return mesh(g,m,parent,0,y,0)
 }
 // Sculpted enclosure, not a simple stack of rectangles.
 function loft(parent,material,rings){
   const n=rings[0].points.length,verts=[],indices=[];
   for(const r of rings)for(const [x,z] of r.points)verts.push(x,r.y,z);
   for(let k=0;k<rings.length-1;k++)for(let j=0;j<n;j++){
     const a=k*n+j,b=k*n+(j+1)%n,c=(k+1)*n+j,d=(k+1)*n+(j+1)%n;
     indices.push(a,c,b,b,c,d);
   }
   // End caps use separate vertices so the side normals stay smooth.
   for(const k of [0,rings.length-1]){
     const base=verts.length/3;for(const [x,z] of rings[k].points)verts.push(x,rings[k].y,z);
     for(let j=1;j<n-1;j++)if(k===0)indices.push(base,base+j,base+j+1);else indices.push(base,base+j+1,base+j);
   }
   const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(verts,3));g.setIndex(indices);g.computeVertexNormals();g.computeBoundingSphere();
   return mesh(g,material,parent);
 }
 const outline=[[-.41,-1.15],[.41,-1.15],[.66,-1.02],[.76,-.78],[.83,-.34],[.84,.32],[.79,.76],[.65,1.03],[.49,1.15],[-.49,1.15],[-.65,1.03],[-.79,.76],[-.84,.32],[-.83,-.34],[-.76,-.78],[-.66,-1.02]];
 function ring(y,sx,sz,dz=0){return {y,points:outline.map(([x,z])=>[x*sx,z*sz+dz])}}
 const chassis=new T.Group();drone.add(chassis);
 loft(chassis,dark,[ring(-.37,.76,.83),ring(-.30,.94,.96),ring(-.16,1,.99),ring(-.075,.96,.98)]);
 loft(chassis,rubber,[ring(-.43,.63,.70),ring(-.39,.74,.82),ring(-.34,.79,.86)]);
 // Seams and small recessed ventilation strips.
 for(const side of [-1,1])for(let i=0;i<8;i++){
   const vent=box(chassis,black,.018,.06,.085,side*.794,-.185,-.48+i*.115);vent.rotation.x=-.15;
 }
 const shell=new T.Group();drone.add(shell);
 // Continuous sculpted lid: longitudinal silhouette + curved transverse sections.
 // This is visual mesh geometry, not a mechanical design.
 const stations=[
   {z:-1.15,w:.39,edge:.115,top:.35},
   {z:-1.08,w:.54,edge:.10,top:.43},
   {z:-.88,w:.66,edge:.087,top:.54},
   {z:-.55,w:.76,edge:.082,top:.61},
   {z:-.14,w:.82,edge:.085,top:.635},
   {z:.28,w:.835,edge:.09,top:.62},
   {z:.57,w:.82,edge:.105,top:.575},
   {z:.79,w:.76,edge:.135,top:.515},
   {z:.98,w:.65,edge:.18,top:.45},
   {z:1.12,w:.52,edge:.225,top:.395}
 ];
 const N=72,M=64;
 function sectionAt(t){
   const z=T.MathUtils.lerp(stations[0].z,stations[stations.length-1].z,t);
   let j=0;while(j<stations.length-2&&stations[j+1].z<z)j++;
   const a=stations[j],b=stations[j+1],l=stations[Math.max(0,j-1)],r=stations[Math.min(stations.length-1,j+2)];
   const h=b.z-a.z,u=(z-a.z)/h;
   const curve=k=>{
     const da=(b[k]-l[k])/(b.z-l.z),db=(r[k]-a[k])/(r.z-a.z);
     const v=(2*u*u*u-3*u*u+1)*a[k]+(u*u*u-2*u*u+u)*h*da+(-2*u*u*u+3*u*u)*b[k]+(u*u*u-u*u)*h*db;
     return T.MathUtils.clamp(v,Math.min(a[k],b[k]),Math.max(a[k],b[k]));
   };
   return {z,w:curve('w'),edge:curve('edge'),top:curve('top')};
 }
 function lidPoint(t,u,inner=false){
   const a=sectionAt(t),v=Math.abs(u);
   // A broad satin crown flows through a rounded shoulder into the side wall.
   const shoulder=Math.pow(Math.max(0,1-Math.pow(v,3.25)),.62);
   const crown=a.edge+(a.top-a.edge)*shoulder;
   const z=a.z-.11*Math.pow(t,9)*v*v+.07*Math.pow(1-t,9)*v*v;
   return new T.Vector3(u*a.w*(inner?.965:1),crown-(inner?.035:0),z);
 }
 function skin(inner){
   const verts=[],idx=[];
   for(let j=0;j<=N;j++)for(let i=0;i<=M;i++){const v=lidPoint(j/N,2*i/M-1,inner);verts.push(v.x,v.y,v.z)}
   for(let j=0;j<N;j++)for(let i=0;i<M;i++){
     const a=j*(M+1)+i,b=a+1,c=a+M+1,d=c+1;
     if(inner)idx.push(a,b,c,b,d,c);else idx.push(a,c,b,b,c,d);
   }
   const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(verts,3));g.setIndex(idx);g.computeVertexNormals();g.computeBoundingSphere();return g;
 }
 const lidMaterial=new T.MeshPhysicalMaterial({color:0x626970,metalness:.38,roughness:.37,clearcoat:.24,clearcoatRoughness:.32});
 const innerMaterial=mat(0x282e33,.18,.62);
 mesh(skin(false),lidMaterial,shell);mesh(skin(true),innerMaterial,shell);
 // Close the edges with a separate rounded-looking dark return flange, leaving the underside visibly hollow.
 const rimVerts=[],rimIdx=[];
 function rimStrip(points){
   const base=rimVerts.length/3;
   for(const [t,u] of points){for(const inner of [false,true]){const v=lidPoint(t,u,inner);rimVerts.push(v.x,v.y,v.z)}}
   for(let i=0;i<points.length-1;i++){const a=base+i*2;rimIdx.push(a,a+1,a+2,a+1,a+3,a+2)}
 }
 rimStrip(Array.from({length:N+1},(_,i)=>[i/N,-1]));
 rimStrip(Array.from({length:N+1},(_,i)=>[i/N,1]));
 rimStrip(Array.from({length:M+1},(_,i)=>[0,2*i/M-1]));
 rimStrip(Array.from({length:M+1},(_,i)=>[1,2*i/M-1]));
 const rimGeo=new T.BufferGeometry();rimGeo.setAttribute('position',new T.Float32BufferAttribute(rimVerts,3));rimGeo.setIndex(rimIdx);rimGeo.computeVertexNormals();
 const rimMat=mat(0x262d32,.28,.55);rimMat.side=T.DoubleSide;mesh(rimGeo,rimMat,shell);
 function surfaceLine(points,material,radius=.006){
   const path=new T.CatmullRomCurve3(points);
   return mesh(new T.TubeGeometry(path,Math.max(16,points.length*3),radius,6,false),material,shell);
 }
 // Thin inset-like shoulder seams follow the actual crown rather than floating over a flat plate.
 const seamMat=mat(0x252a2e,.22,.53);
 for(const side of [-1,1]){
   const pts=Array.from({length:37},(_,i)=>{
     const t=.095+.76*i/36,u=side*(.64+.10*Math.sin(Math.PI*i/36));const v=lidPoint(t,u);v.y+=.002;return v;
   });
   surfaceLine(pts,seamMat,.0045);
   const highlight=pts.map(v=>v.clone().add(new T.Vector3(side*.012,.001,0)));
   surfaceLine(highlight,satin,.0024);
   // Small surface-following vents on each shoulder, recessed dark appearance.
   for(let i=0;i<5;i++){
     const t=.67+i*.022;
     const pts=Array.from({length:8},(_,k)=>{const v=lidPoint(t+.007*k/7,side*(.79+.095*k/7));v.y+=.0015;return v});
     surfaceLine(pts,seamMat,.009);
   }
   // Tiny fastener recess details, placed on the shell surface.
   for(const t of [.20,.81]){
     const v=lidPoint(t,side*.54);const screw=cylinder(shell,seamMat,.022,.022,.004,v.x,v.y+.003,v.z,24);
     box(shell,satin,.024,.003,.004,v.x,v.y+.006,v.z);
   }
 }
 // The nose fascia is part of the lower assembly; only the curved lid lifts away.
 const face=new T.Group();face.position.set(0,.235,1.119);chassis.add(face);
 const fasciaShape=[[-.56,-.12],[.56,-.12],[.64,-.055],[.64,.075],[.53,.145],[-.53,.145],[-.64,.075],[-.64,-.055]];
 const faceShape=new T.Shape();fasciaShape.forEach(([x,y],i)=>i?faceShape.lineTo(x,y):faceShape.moveTo(x,y));faceShape.closePath();
 mesh(new T.ExtrudeGeometry(faceShape,{depth:.026,bevelEnabled:true,bevelSize:.028,bevelThickness:.015,bevelSegments:3,steps:1}),noseBlack,face);
 const centerFace=box(face,dark,.53,.124,.024,0,.008,.047);
 for(const sign of [-1,1]){
   const sensor=mesh(new T.SphereGeometry(.12,32,20),black,chassis,sign*.437,.244,1.185);sensor.scale.set(1,.68,.28);
   const pupil=mesh(new T.SphereGeometry(.073,32,20),glass,chassis,sign*.437,.244,1.214);pupil.scale.set(1,.82,.32);
 }
 const status=lidPoint(.56,0);
 box(shell,black,.20,.007,.034,status.x,status.y+.004,status.z);
 box(shell,led,.125,.008,.015,status.x,status.y+.008,status.z);
 // Decorative screw-head detail on the underside.
 for(const x of [-.48,.48])for(const z of [-.75,.67]){
   cylinder(chassis,silver,.026,.026,.009,x,-.39,z,16);
   box(chassis,black,.030,.010,.004,x,-.395,z);
 }
 const propellers=[];
 // Transparent swept-blade texture simulates a spinning rotor in the rendered scene.
 const blurCanvas=document.createElement('canvas');blurCanvas.width=blurCanvas.height=256;
 const bc=blurCanvas.getContext('2d');bc.translate(128,128);
 const radial=bc.createRadialGradient(0,0,8,0,0,126);
 radial.addColorStop(0,'rgba(180,190,198,0)');radial.addColorStop(.2,'rgba(180,190,198,0)');radial.addColorStop(.42,'rgba(180,190,198,.24)');radial.addColorStop(.82,'rgba(180,190,198,.13)');radial.addColorStop(.98,'rgba(180,190,198,0)');
 bc.fillStyle=radial;bc.beginPath();bc.arc(0,0,126,0,Math.PI*2);bc.fill();
 for(let i=0;i<8;i++){
   const a=i*Math.PI/4;bc.strokeStyle='rgba(208,215,220,.10)';bc.lineWidth=10;bc.beginPath();bc.arc(0,0,102,a,a+.34);bc.stroke();
 }
 const blurTexture=new T.CanvasTexture(blurCanvas);blurTexture.colorSpace=T.SRGBColorSpace;
 const bladeMaterial=mat(0x454b50,.22,.43);bladeMaterial.transparent=true;
 function bladeGeometry(){
   const sh=new T.Shape();sh.moveTo(-.04,-.028);sh.bezierCurveTo(.17,-.09,.45,-.115,.71,-.09);sh.bezierCurveTo(.89,-.08,1.02,-.031,1.025,.009);sh.bezierCurveTo(.84,.078,.60,.07,.33,.049);sh.lineTo(-.04,.032);sh.closePath();
   const g=new T.ExtrudeGeometry(sh,{depth:.017,bevelEnabled:true,bevelSize:.007,bevelThickness:.005,bevelSegments:2,curveSegments:14,steps:1});g.rotateX(-Math.PI/2);g.computeVertexNormals();return g;
 }
 const bladeGeo=bladeGeometry();
 for(const sx of [-1,1])for(const sz of [-1,1]){
   const ax=sx*.66,az=sz*(sz>0?.87:.61),bx=sx*(sz>0?2.18:1.88),bz=sz*(sz>0?1.34:1.52);
   const length=Math.hypot(bx-ax,bz-az);
   const arm=new T.Group();arm.position.set(ax,-.055,az);arm.rotation.y=-Math.atan2(bz-az,bx-ax);chassis.add(arm);
   const armOutline=[[0,-.19],[length*.28,-.165],[length*.82,-.115],[length,-.115],[length+.06,-.06],[length+.06,.06],[length,.115],[length*.82,.115],[length*.28,.165],[0,.19]];
   plate(arm,armMetal,armOutline,.23,-.015,.038);
   plate(arm,dark,armOutline.map(([x,z])=>[x,z*.78]),.055,-.065,.018);
   plate(arm,graphite,[[.10,-.10],[length*.84,-.062],[length*.94,0],[length*.84,.062],[.10,.10]],.014,.229,.01);
   box(arm,black,.015,.015,.21,length*.24,.233,0);
   for(const faceSide of [-1,1]){
     const fastener=cylinder(arm,satin,.032,.032,.008,length*.48,.10,faceSide*.155,24);fastener.rotation.x=Math.PI/2;
     box(arm,noseBlack,.030,.005,.20,length*.76,.236,0);
   }
   // Layered motor appearance and small status light.
   cylinder(chassis,black,.255,.23,.105,bx,-.065,bz,48);
   cylinder(chassis,dark,.22,.24,.17,bx,.045,bz,48);
   cylinder(chassis,silver,.211,.222,.19,bx,.175,bz,56);
   cylinder(chassis,black,.212,.212,.043,bx,.283,bz,48);
   // Localized green indicator window rather than a glowing ring.
   box(chassis,noseBlack,.19,.063,.05,bx,-.015,bz+.226);
   box(chassis,led,.145,.033,.022,bx,-.011,bz+.259);
   for(let j=0;j<12;j++){const a=j*Math.PI/6;const detail=box(chassis,black,.011,.026,.016,bx+Math.cos(a)*.211,.277,bz+Math.sin(a)*.211);detail.rotation.y=-a}
   const foot=new T.Group();foot.position.set(bx,-.108,bz);foot.rotation.z=sx*.21;chassis.add(foot);
   loft(foot,dark,[{y:-.53,points:[[-.055,-.06],[.055,-.06],[.055,.06],[-.055,.06]]},{y:-.33,points:[[-.085,-.079],[.085,-.079],[.085,.079],[-.085,.079]]},{y:0,points:[[-.115,-.09],[.115,-.09],[.115,.09],[-.115,.09]]}]);
   box(foot,rubber,.115,.036,.12,0,-.535,0);
   const rotor=new T.Group();rotor.position.set(bx,.338,bz);drone.add(rotor);
   cylinder(rotor,black,.082,.10,.065,0,0,0,32);cylinder(rotor,silver,.045,.045,.012,0,.036,0,24);
   const blades=new T.Group();rotor.add(blades);mesh(bladeGeo,bladeMaterial,blades,0,.026,0);const opposite=mesh(bladeGeo,bladeMaterial,blades,0,.026,0);opposite.rotation.y=Math.PI;
   for(const sign of [-1,1]){const tip=box(blades,amberTip,.055,.012,.041,sign*.97,.042,sign*.016);tip.rotation.y=sign*.12;}
   const blur=mesh(new T.PlaneGeometry(2.14,2.14),new T.MeshBasicMaterial({map:blurTexture,transparent:true,opacity:0,depthWrite:false,side:T.DoubleSide}),rotor,0,.044,0);blur.rotation.x=-Math.PI/2;
   propellers.push({rotor,blades,blur,phase:(propellers.length+1)*Math.PI/5,direction:sx*sz});
 }
 // Three-axis camera-inspired exterior, with nested lens rings and glass reflections.
 const gimbal=new T.Group();gimbal.position.set(0,-.29,1.12);gimbal.scale.setScalar(1.14);drone.add(gimbal);
 box(gimbal,dark,.68,.14,.27,0,.19,-.08);
 for(const side of [-1,1]){
   const mount=mesh(new T.CapsuleGeometry(.077,.22,5,14),dark,gimbal,side*.326,.018,-.04);mount.rotation.x=-.12;
   const pivot=cylinder(gimbal,silver,.145,.145,.065,side*.315,-.075,.045,48);pivot.rotation.z=Math.PI/2;
   const cap=cylinder(gimbal,black,.101,.101,.071,side*.353,-.075,.045,40);cap.rotation.z=Math.PI/2;
 }
 const camBody=mesh(new T.SphereGeometry(1,40,24),dark,gimbal,0,-.08,.12);camBody.scale.set(.286,.235,.22);
 const housingShape=[[-.235,-.17],[.235,-.17],[.28,-.115],[.28,.115],[.235,.17],[-.235,.17],[-.28,.115],[-.28,-.115]];
 const housingProfile=new T.Shape();housingShape.forEach(([x,y],i)=>i?housingProfile.lineTo(x,y):housingProfile.moveTo(x,y));housingProfile.closePath();
 mesh(new T.ExtrudeGeometry(housingProfile,{depth:.09,bevelEnabled:true,bevelSize:.034,bevelThickness:.028,bevelSegments:3,steps:1}),dark,gimbal,0,-.075,.215);
 const lensGroup=new T.Group();lensGroup.position.set(0,-.07,.25);gimbal.add(lensGroup);lensGroup.rotation.x=Math.PI/2;
 cylinder(lensGroup,black,.207,.228,.15,0,.015,0,56);
 cylinder(lensGroup,silver,.203,.208,.025,0,.103,0,56);
 cylinder(lensGroup,black,.183,.192,.04,0,.133,0,56);
 cylinder(lensGroup,dark,.163,.168,.023,0,.15,0,56);
 cylinder(lensGroup,glass,.151,.151,.014,0,.164,0,56);
 const lens=mesh(new T.SphereGeometry(.145,48,24,0,Math.PI*2,0,Math.PI/2),glass,lensGroup,0,.17,0);lens.scale.y=.30;
 const innerGlass=new T.MeshPhysicalMaterial({color:0x102922,metalness:.38,roughness:.065,clearcoat:1});
 cylinder(lensGroup,innerGlass,.082,.082,.004,0,.208,0,40);
 // Fine ring detail around the camera lens.
 for(let j=0;j<36;j++){const a=j*Math.PI/18;const notch=box(lensGroup,black,.012,.04,.009,Math.cos(a)*.194,.09,Math.sin(a)*.194);notch.rotation.y=-a}
 // Board, component packages, solder and fine traces under the removable shell.
 const board=new T.Group();board.position.y=.15;drone.add(board);
 plate(board,pcb,[[-.67,-.95],[.67,-.95],[.73,-.82],[.73,.82],[.58,.95],[-.58,.95],[-.73,.82],[-.73,-.82]],.055,0,.012);
 for(const x of [-.59,.59])for(const z of [-.76,.76]){cylinder(board,gold,.065,.065,.013,x,.068,z);cylinder(board,black,.037,.037,.015,x,.079,z)}
 const chipY=.145, chipSize=.68;
 box(board,black,.76,.07,.76,0,.091,0);
 box(board,silicon,chipSize,.085,chipSize,0,chipY,0);
 for(let i=0;i<16;i++){let v=-.318+i*.0424;for(const s of [-1,1]){box(board,gold,.022,.026,.11,v,.095,s*.385);box(board,gold,.11,.026,.022,s*.385,.095,v)}}
 for(let i=0;i<12;i++){
   const z=-.76+i*.139;
   if(Math.abs(z)>.40){for(const x of [-.29,.29]){box(board,black,.19,.047,.09,x,.081,z);box(board,silver,.038,.024,.09,x-.1,.08,z);box(board,silver,.038,.024,.09,x+.1,.08,z)}}
   for(const s of [-1,1]){box(board,i%3===0?silver:black,.075,.034,.08,s*.54,.075,z);box(board,gold,.026,.012,.08,s*.60,.069,z)}
 }
 // Surface detail on the chip itself. It becomes a screen-filling die-like texture.
 const die=new T.Group();die.position.y=chipY+.043;board.add(die);
 const dieMats=[mat(0x414441,.55,.45),mat(0x343a3b,.52,.48),mat(0x48423b,.5,.55),mat(0x303638,.58,.42)];
 for(let i=0;i<7;i++)for(let j=0;j<7;j++){
   const x=-.277+i*.092,z=-.277+j*.092;
   box(die,dieMats[(i*3+j*5)%4],.081,.0018,.081,x,.001,z);
   for(let k=0;k<5;k++){box(die,gold,.063,.001,.0008,x,.0022,z-.028+k*.012)}
 }
 // Thin surface interconnects: no random floating effects.
 for(let i=0;i<8;i++){let v=-.32+i*.0914;box(die,silver,.001,.002,.638,v,.003,0);box(die,gold,.638,.002,.001,0,.003,v)}
 const traceMat=new T.LineBasicMaterial({color:0xb69a66,transparent:true,opacity:.53});
 for(let i=0;i<14;i++)for(const s of [-1,1]){
   let z=-.295+i*.0454;let out=.46+(i%3)*.028;const pts=[new T.Vector3(s*.37,.062,z),new T.Vector3(s*out,.062,z),new T.Vector3(s*(out+.06),.062,z+(i%2?1:-1)*.06),new T.Vector3(s*.67,.062,z+(i%2?1:-1)*.06)];
   board.add(new T.Line(new T.BufferGeometry().setFromPoints(pts),traceMat));
 }
 // Camera is driven only by scroll position; the final view is close enough to fill the viewport with the chip.
 const V=(x,y,z)=>new T.Vector3(x,y,z);
 const frames=[
 {t:0,pos:V(.09,1.03,7.55),look:V(0,.12,0)},
 {t:.25,pos:V(3.2,3.0,4.5),look:V(0,.2,0)},
 {t:.49,pos:V(1.45,2.7,2.2),look:V(0,.21,0)},
 {t:.70,pos:V(.39,1.42,.62),look:V(0,.29,0)},
 {t:.85,pos:V(.045,.77,.14),look:V(0,.33,0)},
 {t:1,pos:V(0,.463,.0008),look:V(0,.338,0)}
 ];
 const chipTop=board.position.y+chipY+.043;
 // The final close-up is responsive: horizontal frustum remains narrower than the die.
 frames[5].pos.y=chipTop+.24;frames[5].look.y=chipTop;
 function frameAt(t){let j=0;while(j<frames.length-2&&t>frames[j+1].t)j++;const a=frames[j],b=frames[j+1],u=smooth(a.t,b.t,t);camera.position.copy(a.pos).lerp(b.pos,u);const target=a.look.clone().lerp(b.look,u);const mobile=innerWidth<730;const far=1-smooth(.05,.50,t);camera.position.sub(target).multiplyScalar(1+(mobile?.48:0)*far).add(target);const aspect=innerWidth/Math.max(1,innerHeight);if(t>.85){const cap=.65/(2*Math.tan(T.MathUtils.degToRad(39/2))*Math.max(aspect,1));camera.position.y-=Math.max(0,.24-cap)*smooth(.85,1,t)}camera.up.set(0,1-smooth(.55,.93,t),-smooth(.55,.93,t)).normalize();camera.lookAt(target)}
 // A subtle, depth-aware rear defocus for the opening shot. No blur during the teardown.
 let dof=null;
 if(renderer.capabilities.isWebGL2 && renderer.extensions.has('EXT_color_buffer_float')){
   const target=new T.WebGLRenderTarget(1,1,{type:T.HalfFloatType,minFilter:T.LinearFilter,magFilter:T.LinearFilter,depthBuffer:true});
   target.depthTexture=new T.DepthTexture(1,1,T.UnsignedIntType);
   const uniforms={image:{value:target.texture},depth:{value:target.depthTexture},pixel:{value:new T.Vector2(1,1)},focus:{value:6},strength:{value:0},nearClip:{value:camera.near},farClip:{value:camera.far}};
   const material=new T.ShaderMaterial({
     uniforms,depthTest:false,depthWrite:false,
     vertexShader:'varying vec2 vUv; void main(){vUv=uv; gl_Position=vec4(position.xy,0.,1.);}',
     fragmentShader:`
       uniform sampler2D image; uniform sampler2D depth;
       uniform vec2 pixel; uniform float focus,strength,nearClip,farClip;
       varying vec2 vUv;
       float distanceAt(vec2 uv){float d=texture2D(depth,uv).r;return nearClip*farClip/(farClip-(farClip-nearClip)*d);}
       void main(){
         float z=distanceAt(vUv);
         float amount=smoothstep(focus+.42,focus+2.6,z)*strength;
         vec4 color=texture2D(image,vUv);
         vec4 sum=color*2.;float weight=2.;
         for(int i=0;i<12;i++){
           float angle=float(i)*2.39996323;
           float r=sqrt((float(i)+.5)/12.);
           vec2 sampleUV=clamp(vUv+vec2(cos(angle),sin(angle))*pixel*r*amount,vec2(0.),vec2(1.));
           float otherZ=distanceAt(sampleUV);
           float w=smoothstep(focus+.22,focus+.65,otherZ);
           sum+=texture2D(image,sampleUV)*w;weight+=w;
         }
         gl_FragColor=mix(color,sum/weight,smoothstep(.05,.65,amount));
         #include <tonemapping_fragment>
         #include <colorspace_fragment>
       }`
   });
   const post=new T.Scene();post.add(new T.Mesh(new T.PlaneGeometry(2,2),material));
   dof={target,uniforms,post,camera:new T.Camera()};
 }
 const focusPoint=new T.Vector3(),pixelSize=new T.Vector2();
 let lastW=0,lastH=0,lastTime=0;
 renderFrame=(time)=>{
   if(lastW!==innerWidth||lastH!==innerHeight){lastW=innerWidth;lastH=innerHeight;renderer.setSize(lastW,lastH,false);camera.aspect=lastW/Math.max(1,lastH);camera.updateProjectionMatrix();if(dof){renderer.getDrawingBufferSize(pixelSize);dof.target.setSize(pixelSize.x,pixelSize.y);dof.uniforms.pixel.value.set(1/pixelSize.x,1/pixelSize.y)}needs=true}
   const open=smooth(.10,.52,p);shell.position.set(-2.35*open,1.35*open,-1.30*open);shell.rotation.z=-.31*open;shell.rotation.y=.38*open;
   // Animation speed is purely a visual effect, independent of any real motor.
   const dt=lastTime?Math.min((time-lastTime)/1000,.05):0;lastTime=time;
   const spin=motion.matches?0:1-smooth(.10,.44,p);
   bladeMaterial.opacity=1-.60*spin;bladeMaterial.depthWrite=spin<.35;
   propellers.forEach(o=>{
     o.phase=(o.phase+dt*16*o.direction*spin)%(Math.PI*2);
     o.rotor.rotation.y=o.phase;o.blur.material.opacity=.82*spin;o.blur.visible=spin>.02;
   });
   frameAt(p);
   const defocus=motion.matches?0:1-smooth(.08,.25,p);
   if(dof&&defocus>.015){
     camera.updateMatrixWorld();
     focusPoint.set(0,.06,1.38).applyMatrix4(camera.matrixWorldInverse);
     dof.uniforms.focus.value=-focusPoint.z;
     dof.uniforms.strength.value=3.8*renderer.getPixelRatio()*defocus;
     renderer.setRenderTarget(dof.target);renderer.render(scene,camera);
     renderer.setRenderTarget(null);renderer.render(dof.post,dof.camera);
   }else renderer.render(scene,camera);
   needs=false;
   if(p<.44&&!motion.matches)requestDraw();
 };
 document.querySelector('#hardware').addEventListener('webglcontextlost',e=>{e.preventDefault();renderFrame=null;sceneEl.classList.remove('ready')});
 readScroll();sceneEl.classList.add('ready');requestDraw();
} catch(err){console.warn('3D unavailable; using accessible visual fallback.',err);sceneEl.classList.remove('ready')}
