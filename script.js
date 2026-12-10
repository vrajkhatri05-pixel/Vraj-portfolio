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
 scene.add(new T.HemisphereLight(0xe6edf4,0x303035,2.1));
 function light(color,intensity,x,y,z){const l=new T.DirectionalLight(color,intensity);l.position.set(x,y,z);scene.add(l)}
 light(0xfff2de,3.1,4,7,5);light(0xc5d9f1,2.8,-5,3,-4);light(0xe6b27b,1.3,2,1,-6);
 const mat=(color,metalness=.25,roughness=.48)=>new T.MeshStandardMaterial({color,metalness,roughness});
 const graphite=mat(0x444a4e,.52,.36), dark=mat(0x23282b,.44,.46), rubber=mat(0x111416,.12,.7), silver=mat(0x858e93,.8,.33), gold=mat(0xb58b55,.72,.38), pcb=mat(0x263b35,.18,.58), black=mat(0x15191b,.36,.42), silicon=mat(0x383b3d,.56,.51);
 const led=new T.MeshStandardMaterial({color:0xd3a46f,emissive:0xb47c3a,emissiveIntensity:.65,metalness:.2,roughness:.35});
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
 const outline=[[-.64,-1.12],[.64,-1.12],[.87,-.75],[.81,.56],[.58,1.18],[-.58,1.18],[-.81,.56],[-.87,-.75]];
 const chassis=new T.Group();drone.add(chassis);
 plate(chassis,dark,outline,.20,-.25,.06);
 plate(chassis,rubber,outline.map(([x,z])=>[x*.9,z*.92]),.13,-.43,.035);
 for(const side of [-1,1])for(let i=0;i<8;i++)box(chassis,black,.032,.09,.065,side*.77,-.12,-.53+i*.14);
 const shell=new T.Group();drone.add(shell);
 plate(shell,graphite,outline,.26,.38,.10);
 plate(shell,dark,[[-.48,-.98],[.48,-.98],[.63,-.48],[.46,.78],[-.46,.78],[-.63,-.48]],.035,.72,.025);
 // Small inlaid status bar and shell vents.
 box(shell,led,.27,.012,.035,0,.78,.73);
 for(let i=0;i<5;i++)for(const sign of [-1,1])box(shell,black,.035,.015,.17,sign*(.38+i*.038),.765,-.5);
 const propellers=[];
 for(const sx of [-1,1])for(const sz of [-1,1]){
   const ax=sx*.62,az=sz*.64,bx=sx*2.02,bz=sz*1.67;
   const arm=box(chassis,graphite,Math.hypot(bx-ax,bz-az),.19,.29,(ax+bx)/2,.04,(az+bz)/2);
   arm.rotation.y=-Math.atan2(bz-az,bx-ax);
   const strip=box(chassis,dark,Math.hypot(bx-ax,bz-az)*.85,.026,.13,(ax+bx)/2,.15,(az+bz)/2);strip.rotation.y=arm.rotation.y;
   cylinder(chassis,dark,.23,.25,.34,bx,.06,bz);
   cylinder(chassis,silver,.207,.207,.075,bx,.24,bz);
   cylinder(chassis,led,.218,.218,.025,bx,-.052,bz);
   for(let j=0;j<12;j++){let a=j*Math.PI/6;box(chassis,black,.025,.14,.028,bx+Math.cos(a)*.222,.09,bz+Math.sin(a)*.222)}
   cylinder(chassis,rubber,.075,.055,.29,bx,-.26,bz);
   const prop=new T.Group();prop.position.set(bx,.32,bz);drone.add(prop);propellers.push(prop);
   cylinder(prop,dark,.085,.11,.09,0,0,0);
   const blade=[[-.055,-.04],[.21,-.10],[.69,-.10],[.94,-.045],[.96,.014],[.65,.065],[.27,.052]];
   plate(prop,graphite,blade,.025,.025,.007);plate(prop,graphite,blade.map(([x,z])=>[-x,-z]),.025,.025,.007);
 }
 const gimbal=new T.Group();gimbal.position.set(0,-.29,1.12);drone.add(gimbal);
 box(gimbal,dark,.63,.39,.40,0,0,0);
 for(const side of [-1,1]){const c=cylinder(gimbal,silver,.19,.19,.09,side*.34,0,0);c.rotation.z=Math.PI/2}
 const lensGroup=new T.Group();lensGroup.position.set(0,0,.23);gimbal.add(lensGroup);lensGroup.rotation.x=Math.PI/2;
 cylinder(lensGroup,black,.24,.24,.14);cylinder(lensGroup,silver,.212,.212,.032,0,.085);cylinder(lensGroup,black,.19,.19,.03,0,.106);cylinder(lensGroup,glass,.151,.151,.025,0,.125);mesh(new T.SphereGeometry(.112,24,16,0,Math.PI*2,0,Math.PI/2),glass,lensGroup,0,.132,0);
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
 {t:0,pos:V(4.3,2.6,6.6),look:V(0,.08,0)},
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
 let lastW=0,lastH=0;
 renderFrame=(time)=>{
   if(lastW!==innerWidth||lastH!==innerHeight){lastW=innerWidth;lastH=innerHeight;renderer.setSize(lastW,lastH,false);camera.aspect=lastW/Math.max(1,lastH);camera.updateProjectionMatrix();needs=true}
   const open=smooth(.10,.52,p);shell.position.set(-2.35*open,1.35*open,-1.30*open);shell.rotation.z=-.31*open;shell.rotation.y=.38*open;
   propellers.forEach((o,i)=>{o.rotation.y=i*Math.PI/5+(motion.matches?0:time*.00065*(i%2?1:-1))*(1-smooth(.10,.44,p))});
   frameAt(p);renderer.render(scene,camera);needs=false;
   if(p<.22&&!motion.matches)requestDraw();
 };
 document.querySelector('#hardware').addEventListener('webglcontextlost',e=>{e.preventDefault();renderFrame=null;sceneEl.classList.remove('ready')});
 readScroll();sceneEl.classList.add('ready');requestDraw();
} catch(err){console.warn('3D unavailable; using accessible visual fallback.',err);sceneEl.classList.remove('ready')}
