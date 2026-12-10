/* A single camera journey. The drone is a procedural illustration, not a flight project. */
const sceneEl=document.querySelector('#scene'), root=document.documentElement, hero=document.querySelector('.journey'), core=document.querySelector('.core-copy'), progress=document.querySelector('.page-progress i'), stage=document.querySelector('#scene-stage');
const motion=matchMedia('(prefers-reduced-motion: reduce)');
const clamp=x=>Math.max(0,Math.min(1,x));
const smooth=(a,b,x)=>{const t=clamp((x-a)/(b-a));return t*t*(3-2*t)};
let p=0,visible=true,renderFrame=null,needs=true;
function readScroll(){
 const top=hero.getBoundingClientRect().top;
 p=motion.matches?(top < -hero.offsetHeight*.65 ? 1:0):clamp(-top/Math.max(1,hero.offsetHeight-innerHeight));
 const reveal=motion.matches?0:smooth(.79,.96,p);
 root.style.setProperty('--intro-alpha',String(1-smooth(.08,.35,p)));
 root.style.setProperty('--core-alpha',String(reveal));
 root.style.setProperty('--chip-alpha',String(smooth(.38,.86,p)));
 root.style.setProperty('--drone-scale',String(1+p*2.5));
 core.classList.toggle('active',reveal>.6);
 stage.textContent=p<.25?'01 / THE SYSTEM':p<.55?'01 / INSIDE THE SYSTEM':'02 / THE CORE';
 progress.style.transform='scaleX('+clamp(scrollY/Math.max(1,document.documentElement.scrollHeight-innerHeight))+')';
 needs=true;requestDraw();
}
let scheduled=false;
function requestDraw(){if(!scheduled&&renderFrame){scheduled=true;requestAnimationFrame(t=>{scheduled=false;if(visible&&renderFrame)renderFrame(t)})}}
addEventListener('scroll',readScroll,{passive:true});addEventListener('resize',readScroll,{passive:true});motion.addEventListener?.('change',readScroll);readScroll();
document.addEventListener('visibilitychange',()=>{visible=!document.hidden;if(visible){needs=true;requestDraw()}});
try {
 const T=await import('https://cdn.jsdelivr.net/npm/three@0.160.1/build/three.module.js');
 const renderer=new T.WebGLRenderer({canvas:document.querySelector('#hardware'),antialias:true,alpha:false,powerPreference:'high-performance'});
 renderer.setPixelRatio(Math.min(devicePixelRatio,1.65));renderer.outputColorSpace=T.SRGBColorSpace;renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.15;
 const scene=new T.Scene();scene.background=new T.Color(0x101519);scene.fog=new T.FogExp2(0x101519,.035);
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
 light(0xfff2de,3.1,4,7,5);light(0xc5d9f1,2.8,-5,3,-4);light(0xe6b27b,1.3,2,1,-6);
 const mat=(color,metalness=.25,roughness=.48)=>new T.MeshStandardMaterial({color,metalness,roughness});
 const graphite=new T.MeshPhysicalMaterial({color:0x545a60,metalness:.42,roughness:.39,clearcoat:.24,clearcoatRoughness:.36}), dark=mat(0x242a2e,.28,.52), rubber=mat(0x111416,.06,.82), silver=mat(0x92999d,.86,.28), gold=mat(0xb58b55,.72,.38), pcb=mat(0x263b35,.18,.58), black=mat(0x15191b,.36,.42), silicon=mat(0x383b3d,.56,.51);
 const led=new T.MeshStandardMaterial({color:0xb4ccac,emissive:0x83b97e,emissiveIntensity:.65,metalness:.2,roughness:.35});
 const glass=new T.MeshPhysicalMaterial({color:0x263e4a,metalness:.65,roughness:.13,clearcoat:1,clearcoatRoughness:.08});
 const drone=new T.Group();scene.add(drone);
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
 const outline=[[-.43,-1.15],[.43,-1.15],[.65,-1.02],[.76,-.78],[.83,-.34],[.84,.32],[.73,.76],[.49,1.13],[-.49,1.13],[-.73,.76],[-.84,.32],[-.83,-.34],[-.76,-.78],[-.65,-1.02]];
 function ring(y,sx,sz,dz=0){return {y,points:outline.map(([x,z])=>[x*sx,z*sz+dz])}}
 const chassis=new T.Group();drone.add(chassis);
 loft(chassis,dark,[ring(-.37,.76,.83),ring(-.30,.94,.96),ring(-.16,1,.99),ring(-.075,.96,.98)]);
 loft(chassis,rubber,[ring(-.43,.63,.70),ring(-.39,.74,.82),ring(-.34,.79,.86)]);
 // Seams and small recessed ventilation strips.
 for(const side of [-1,1])for(let i=0;i<8;i++){
   const vent=box(chassis,black,.018,.06,.085,side*.794,-.185,-.48+i*.115);vent.rotation.x=-.15;
 }
 const shell=new T.Group();drone.add(shell);
 loft(shell,graphite,[ring(.035,.99,1.01),ring(.10,1.045,1.02),ring(.29,1.04,1.01),ring(.48,.91,.96,-.025),ring(.64,.72,.84,-.055),ring(.69,.57,.71,-.085)]);
 loft(shell,dark,[ring(.027,.975,.997),ring(.055,1.018,1.012),ring(.075,1.02,1.014)]);
 // Fine top accent, sculpted panel and inset forward-facing optical windows.
 const crown=[[-.33,-.79],[.33,-.79],[.48,-.52],[.40,.34],[.25,.58],[-.25,.58],[-.40,.34],[-.48,-.52]];
 plate(shell,graphite,crown,.018,.675,.015);
 box(shell,black,.32,.017,.055,0,.714,.36);box(shell,led,.245,.018,.025,0,.719,.36);
 for(const sign of [-1,1]){
   for(let i=0;i<5;i++)box(shell,black,.025,.012,.12,sign*(.26+i*.036),.682,-.51);
   const sensor=mesh(new T.SphereGeometry(.12,24,16),black,shell,sign*.30,.21,1.105);sensor.scale.set(1,.62,.28);
   const pupil=mesh(new T.SphereGeometry(.073,24,16),glass,shell,sign*.30,.21,1.138);pupil.scale.set(1,.82,.32);
   box(shell,dark,.16,.035,.045,sign*.35,.34,1.02);
 }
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
   const ax=sx*.65,az=sz*.61,bx=sx*(sz>0?2.12:1.98),bz=sz*(sz>0?1.65:1.58);
   const length=Math.hypot(bx-ax,bz-az);
   const arm=new T.Group();arm.position.set(ax,-.055,az);arm.rotation.y=-Math.atan2(bz-az,bx-ax);chassis.add(arm);
   const armOutline=[[0,-.19],[length*.28,-.165],[length*.82,-.115],[length,-.115],[length+.06,-.06],[length+.06,.06],[length,.115],[length*.82,.115],[length*.28,.165],[0,.19]];
   plate(arm,graphite,armOutline,.19,0,.038);
   plate(arm,dark,armOutline.map(([x,z])=>[x,z*.78]),.055,-.065,.018);
   plate(arm,graphite,[[.10,-.10],[length*.84,-.062],[length*.94,0],[length*.84,.062],[.10,.10]],.014,.213,.01);
   box(arm,black,.015,.015,.21,length*.24,.217,0);
   // Layered motor appearance and small status light.
   cylinder(chassis,black,.245,.225,.09,bx,-.066,bz,48);
   cylinder(chassis,dark,.22,.24,.17,bx,.045,bz,48);
   cylinder(chassis,silver,.211,.222,.17,bx,.185,bz,48);
   cylinder(chassis,black,.212,.212,.043,bx,.283,bz,48);
   cylinder(chassis,led,.23,.23,.019,bx,-.032,bz,48);
   for(let j=0;j<16;j++){const a=j*Math.PI/8;const detail=box(chassis,black,.015,.055,.024,bx+Math.cos(a)*.212,.205,bz+Math.sin(a)*.212);detail.rotation.y=-a}
   const foot=cylinder(chassis,rubber,.079,.052,.27,bx,-.23,bz);foot.rotation.z=-sx*.12;
   const rotor=new T.Group();rotor.position.set(bx,.338,bz);drone.add(rotor);
   cylinder(rotor,black,.082,.10,.065,0,0,0,32);cylinder(rotor,silver,.045,.045,.012,0,.036,0,24);
   const blades=new T.Group();rotor.add(blades);mesh(bladeGeo,bladeMaterial,blades,0,.026,0);const opposite=mesh(bladeGeo,bladeMaterial,blades,0,.026,0);opposite.rotation.y=Math.PI;
   const blur=mesh(new T.PlaneGeometry(2.14,2.14),new T.MeshBasicMaterial({map:blurTexture,transparent:true,opacity:0,depthWrite:false,side:T.DoubleSide}),rotor,0,.044,0);blur.rotation.x=-Math.PI/2;
   propellers.push({rotor,blades,blur,phase:(propellers.length+1)*Math.PI/5,direction:sx*sz});
 }
 // Three-axis camera-inspired exterior, with nested lens rings and glass reflections.
 const gimbal=new T.Group();gimbal.position.set(0,-.28,1.02);drone.add(gimbal);
 box(gimbal,dark,.68,.14,.27,0,.19,-.08);
 for(const side of [-1,1]){
   const mount=mesh(new T.CapsuleGeometry(.077,.22,5,14),dark,gimbal,side*.326,.018,-.04);mount.rotation.x=-.12;
   const pivot=cylinder(gimbal,silver,.145,.145,.065,side*.315,-.075,.045,48);pivot.rotation.z=Math.PI/2;
   const cap=cylinder(gimbal,black,.101,.101,.071,side*.353,-.075,.045,40);cap.rotation.z=Math.PI/2;
 }
 const camBody=mesh(new T.SphereGeometry(1,40,24),dark,gimbal,0,-.08,.12);camBody.scale.set(.286,.235,.22);
 const lensGroup=new T.Group();lensGroup.position.set(0,-.07,.25);gimbal.add(lensGroup);lensGroup.rotation.x=Math.PI/2;
 cylinder(lensGroup,black,.207,.228,.15,0,.015,0,56);
 cylinder(lensGroup,silver,.203,.208,.025,0,.103,0,56);
 cylinder(lensGroup,black,.183,.192,.04,0,.133,0,56);
 cylinder(lensGroup,dark,.163,.168,.023,0,.15,0,56);
 cylinder(lensGroup,glass,.151,.151,.014,0,.164,0,56);
 const lens=mesh(new T.SphereGeometry(.145,48,24,0,Math.PI*2,0,Math.PI/2),glass,lensGroup,0,.17,0);lens.scale.y=.30;
 const innerGlass=new T.MeshPhysicalMaterial({color:0x162a34,metalness:.3,roughness:.08,clearcoat:1});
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
 {t:0,pos:V(2.65,1.85,7.3),look:V(0,.10,0)},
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
 let lastW=0,lastH=0,lastTime=0;
 renderFrame=(time)=>{
   if(lastW!==innerWidth||lastH!==innerHeight){lastW=innerWidth;lastH=innerHeight;renderer.setSize(lastW,lastH,false);camera.aspect=lastW/Math.max(1,lastH);camera.updateProjectionMatrix();needs=true}
   const open=smooth(.10,.52,p);shell.position.set(-2.35*open,1.35*open,-1.30*open);shell.rotation.z=-.31*open;shell.rotation.y=.38*open;
   // Animation speed is purely a visual effect, independent of any real motor.
   const dt=lastTime?Math.min((time-lastTime)/1000,.05):0;lastTime=time;
   const spin=motion.matches?0:1-smooth(.10,.44,p);
   bladeMaterial.opacity=1-.60*spin;bladeMaterial.depthWrite=spin<.35;
   propellers.forEach(o=>{
     o.phase=(o.phase+dt*16*o.direction*spin)%(Math.PI*2);
     o.rotor.rotation.y=o.phase;o.blur.material.opacity=.82*spin;o.blur.visible=spin>.02;
   });
   frameAt(p);renderer.render(scene,camera);needs=false;
   if(p<.44&&!motion.matches)requestDraw();
 };
 document.querySelector('#hardware').addEventListener('webglcontextlost',e=>{e.preventDefault();renderFrame=null;sceneEl.classList.remove('ready')});
 readScroll();sceneEl.classList.add('ready');requestDraw();
} catch(err){console.warn('3D unavailable; using accessible visual fallback.',err);sceneEl.classList.remove('ready')}
