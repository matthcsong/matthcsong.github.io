'use strict';
(()=>{
const stage=document.querySelector('.motion'),canvas=stage.querySelector('canvas'),c=canvas.getContext('2d');
const ball=document.getElementById('ball'),hint=document.getElementById('hint'),reset=document.getElementById('reset');
// Give side contacts room to extend past the simulation boundary.
const bleed=8;
canvas.style.insetInline=-bleed+'px';
canvas.style.width='calc(100% + '+2*bleed+'px)';
const portrait=document.querySelector('header .photo');
const discovery=document.getElementById('discovery');
const pi=Math.PI,tau=2*pi,clamp=(x,a,b)=>Math.max(a,Math.min(b,x)),dt=1/240;
let W,H,R,G,floor,b,mode='idle',history=[],marks=[],ghosts=[],drag=null,frame=0,last=0,acc=0,clock=0;
const sample=(o,time=clock)=>({x:o.x,y:o.y,a:o.a,time});
let guide=null,fade=1,wallHit=null;
const ease=t=>t*t*(3-2*t);
const reduced=window.matchMedia('(prefers-reduced-motion: reduce)');
// Keep incidental taps neutral and make the zero-forward-speed shot easy to time.
const chargeDelay=120, verticalMs=1000, holdMs=1400;
const chargeAt=ms=>clamp((ms-chargeDelay)/(holdMs-chargeDelay),0,1);
// With I=2mR²/5 the sticking solution is vx'=(5vx+2Rω)/7.
const maxRatio=2.5/chargeAt(verticalMs);
const spinAt=(vx,amount)=>-maxRatio*amount*vx/R;
function startBall(){
 const x=W*(W<530?.16:.201),y=H*.402;
 return {x,y,vx:0,vy:0,a:.24,spin:0};
}
// Canvas y is positive downward, so clockwise spin is positive.
const mu=.94, restitution=.68, rolling=.25;
function baseShot(p){
 const direction=p.x>W/2?-1:1;
 const room=direction>0?W-R-p.x:p.x-R;
 const rise=Math.max(0,(p.y-R)*.88);
 const up=Math.sqrt(2*G*rise);
 const impactSpeed=Math.sqrt(2*G*(floor-p.y+rise));
 const flight=(up+impactSpeed)/G;
 // Fit the standard shot and the spin scale to the available room.
 const probe={x:p.x,y:p.y,a:0,vx:0,vy:-up,spin:0};
 let t=0;
 do{step(probe,dt,()=>{});t+=dt}while(!settled(probe)&&t<8);
 const k=5/7;
 const duration=flight+k*Math.max(0,t-flight);
 const quadratic=k*k/(2*G*rolling);
 const reach=.955*room;
 const speed=2*reach/(duration+Math.sqrt(duration*duration+4*quadratic*reach));
 // Leave enough friction impulse for reversal on the shortest screens.
 const limit=mu*(1+restitution)*impactSpeed/1.24;
 return {vx:direction*Math.min(speed,limit),vy:-up};
}
function step(p,h,impact,onWall){
 p.vy+=G*h;p.y+=p.vy*h;p.x+=p.vx*h;p.a=(p.a+p.spin*h)%tau;
 if(p.x<R||p.x>W-R){
   p.x=clamp(p.x,R,W-R);p.vx*=-.73;
   onWall?.(p);
 }
 if(p.y<R){p.y=R;p.vy=Math.abs(p.vy)*.6}
 if(p.y>=floor){
  p.y=floor;
  const bounce=p.vy>Math.sqrt(G*3.8),e=bounce?restitution:0,normal=(1+e)*p.vy;
  // Effective tangential mass is 2m/7, impulse capped by Coulomb friction.
  const stick=(p.spin*R-p.vx)*2/7;
  const impulse=clamp(stick,-mu*normal,mu*normal);
  p.vx+=impulse;p.spin-=2.5*impulse/R;
  if(bounce)impact(p);
  p.vy*=-e;
  // Only apply the rolling loss after sliding has ceased.
  if(!bounce&&Math.abs(stick)<=mu*normal){
   const speed=Math.max(0,Math.abs(p.vx)-G*rolling*h);
   p.vx=Math.sign(p.vx)*speed;
   p.spin=p.vx/R;
  }
 }
}
function settled(p){
 return p.y===floor&&!p.vy&&Math.abs(p.vx)<.2&&Math.abs(p.spin)<.1;
}
// Fit only the first tap, once per layout. The wall and floor can be hit in
// different orders, so the stopping position isn't monotone in launch speed.
let openingBoost=0;
function fitOpening(target){
 const origin=startBall(),base=baseShot(origin);
 let best=0,error=Infinity;
 const ignoreHit=()=>{};
 for(let i=0;i<=30;i++){
   const boost=.25+i*.02;
   const p={...origin,vx:base.vx*(1+boost),vy:base.vy};
   for(let j=0;j<1200&&!settled(p);j++)step(p,dt,ignoreHit);
   const miss=Math.abs(p.x-target);
   if(miss<error){best=boost;error=miss}
   if(error<R*.1)break;
 }
 return best;
}
// Blend back to the original launch as the hold begins, keeping spin timing intact.
function shot(base,charge,opening){
 const boost=opening ? openingBoost : 0;
 const vx=base.vx*(1+boost*(1-ease(Math.min(1,charge/.25))));
 return {vx,vy:base.vy,spin:spinAt(base.vx,charge)};
}
// Trace a copy of the launch state. Physics, impact tests and sampling times
// are identical during playback. No pixels or angles are extrapolated.
function trace(launch,charge,firstOnly=false){
 const q={...b,...launch},points=[sample(q,0)],hits=[];
 for(let i=1;i<=2400;i++){
   step(q,dt,p=>{
     const hit=sample(p,i*dt);
     const prev=hits.at(-1);
     // Collapse coincident ripples gently as the bounce becomes vertical.
     hit.opacity=prev?clamp(Math.abs(hit.x-prev.x)/(.78*R),0,1):1;
     hits.push(hit);
   });
   points.push(sample(q,i*dt));
   // In hand, show just the approach to the first contact.
   if(firstOnly && q.y===floor)break;
   if(settled(q))break;
 }
 const echoes=[];
 const first=Math.round((hits[0]?.time||0)/dt);
 // Preserve the layered ink spheres, positioning each along the real arc.
 if(first&&!firstOnly){
   const span=Math.abs(points[first].x-b.x);
   const count=Math.min(4,Math.floor(span/(R*1.75)));
   for(let j=count;j>=1;j--){
     const i=Math.round(first*j*.62*R/span);
     echoes.push({p:points[i],r:R,alpha:.255-j*.041});
   }
   if(span>7*R){
     const samples=span>12*R?[.34,.535]:[.5];
     for(const f of samples)echoes.push({p:points[Math.round(first*f)],r:.67*R,alpha:.14});
   }
   let previous=points[first];
   for(let i=1;i<hits.length;i++){
     const apex=points[Math.round((hits[i-1].time+hits[i].time)/(2*dt))];
     const separation=Math.hypot(previous.x-apex.x,previous.y-apex.y)/R;
     const fade=clamp((separation-.65)/.45,0,1)*clamp((floor-apex.y)/R/.28,0,1);
     if(fade>0)echoes.push({p:apex,r:.67*R,alpha:.15*fade});
     previous=apex;
   }
 }
 return {launch,charge,points,hits,echoes};
}
function preview(){
 history=[];marks=[];ghosts=[];
 guide=trace(shot(baseShot(b),0,true),0);
}
function dotted(points,opacity){
 c.save();c.globalAlpha=opacity;
 c.beginPath();c.lineCap='round';c.lineWidth=1.95;c.setLineDash([.1,W<500?4.3:5.5]);
 c.strokeStyle='#087769bb';
 // Both the diagram and the live trail follow the bottom of the sphere.
 for(const p of points)c.lineTo(p.x,p.y+R);
 c.stroke();c.restore();
}
function circle(x,y,r,fill){c.beginPath();c.arc(x,y,r,0,tau);c.fillStyle=fill;c.fill()}
// Geodesic shell, built once from the icosahedron's edges. Keep its geometry
// and drawing separate from the integration and pointer handling.
function makeShell(){
 const phi=(1+Math.sqrt(5))/2,points=[],faces=[],mid=new Map();
 const normalise=v=>{const l=Math.hypot(...v);return v.map(q=>q/l)};
 for(let s of [-1,1])for(let t of [-1,1])points.push([0,s,t*phi],[s,t*phi,0],[s*phi,0,t]);
 const near=(i,j)=>points[i].reduce((v,x,k)=>v+(x-points[j][k])**2,0)<4.01;
 const half=(i,j)=>{
   let key=i*12+j;
   if(!mid.has(key))mid.set(key,points.push(points[i].map((q,k)=>(q+points[j][k])/2))-1);
   return mid.get(key);
 };
 for(let i=0;i<12;i++)for(let j=i+1;j<12;j++)if(near(i,j))
 for(let k=j+1;k<12;k++)if(near(i,k)&&near(j,k)){
   const a=half(i,j),b=half(j,k),d=half(i,k);
   faces.push([i,a,d],[j,b,a],[k,d,b],[a,b,d]);
 }
 const verts=points.map(normalise);
 const tris=faces.map((idx,id)=>{
   const n=normalise([0,1,2].map(k=>idx.reduce((s,i)=>s+verts[i][k],0)));
   return {idx,n,id};
 });
 const visible=tris.filter(({n})=>n[2]>.6);
 const accent=visible.sort(({n:a},{n:b})=>(a[0]-.32)**2+(a[1]+.36)**2-(b[0]-.32)**2-(b[1]+.36)**2)[0];
 const edges=new Map();
 for(const f of tris)for(let i=0;i<3;i++){
   const a=f.idx[i],b=f.idx[(i+1)%3],key=Math.min(a,b)*100+Math.max(a,b);
   if(!edges.has(key))edges.set(key,{a,b,t:[]});
   edges.get(key).t.push(f.id);
 }
 return {verts,tris,edges:[...edges.values()],accent:accent.id};
}
const shell=makeShell();
function globe(p,r,alpha=1,ghost=false){
 c.save();c.translate(p.x,p.y);c.globalAlpha=alpha;
 // A slightly oblique axis lets the facets roll past the viewer.
 const spin=p.a-.24,ct=Math.cos(spin),st=Math.sin(spin);
 const project=([x,y,z])=>{
   const ax=.98877*x+.14944*z,az=.98877*z-.14944*x;
   const ay=.98007*y-.19867*az,depth=.19867*y+.98007*az;
   const h=ct*ax-st*ay,v=st*ax+ct*ay;
   return [h,.92106*v+.38942*depth,.92106*depth-.38942*v];
 };
 const xy=shell.verts.map(v=>{let [x,y]=project(v);return [x*r,y*r]});
 const normals=shell.tris.map(f=>project(f.n));
 const front=normals.map(n=>n[2]>0);
 c.lineJoin='round';c.lineCap='round';
 for(const {idx,id} of shell.tris){
   if(!front[id])continue;
   const [a,b,d]=idx,[x,y,z]=normals[id];
   c.beginPath();c.moveTo(...xy[a]);c.lineTo(...xy[b]);c.lineTo(...xy[d]);c.closePath();
   const shade=Math.max(0,Math.min(1,.56+.34*x+.46*y-.25*z));
   c.fillStyle=ghost?'#c9f5ef':id===shell.accent?'#c6ff28':
     'rgba('+Math.round(246-shade*143)+','+Math.round(255-shade*32)+','+Math.round(251-shade*47)+',.93)';
   c.fill();
   if(!ghost&&drag?.charge>0&&id!==shell.accent){
     // Charge the actual shell facets from bottom to top.
     const lit=clamp((drag.charge-(1-y)*.43)*7,0,1);
     c.fillStyle='rgba(197,255,40,'+(.39*lit)+')';
     c.fill();
   }
 }
 const scale=clamp(r/36,.72,1.2);
 for(let kind of ghost?[1,2]:[0,1,2]){
   c.beginPath();
   for(const {a,b,t} of shell.edges){
     if(Number(front[t[0]])+Number(front[t[1]])!==kind)continue;
     c.moveTo(...xy[a]);c.lineTo(...xy[b]);
   }
   c.strokeStyle=ghost?(kind===1?'#0f9486':'#33ab9e'):['#17796722','#005b48','#00654fc4'][kind];
   c.lineWidth=scale*[.65,1.62,.84][kind];c.stroke();
 }
 if(!ghost){
   for(let i=0;i<12;i++)if(project(shell.verts[i])[2]>.15)circle(xy[i][0],xy[i][1],1.74*scale,'#00654f');
 }
 c.restore();
}

function drawCharge(amount){
 // A fine ink arc and a lime bead leave the portrait and paper untouched.
 const ccw=b.spin<0;
 const r=R+5, start=-pi/2, end=start+(ccw?-1:1)*tau*amount;
 c.save();c.lineCap='round';
 c.beginPath();c.arc(b.x,b.y,r,start,start+tau);
 c.strokeStyle='rgba(0,101,79,.18)';c.lineWidth=1;c.stroke();
 c.beginPath();c.arc(b.x,b.y,r,start,end,ccw);
 c.strokeStyle='#006a55';c.lineWidth=3.2;c.stroke();
 c.strokeStyle='#c6ff28';c.lineWidth=1.7;c.stroke();
 if(amount<1){
   const x=b.x+r*Math.cos(end),y=b.y+r*Math.sin(end);
   circle(x,y,3.2,'#005b48');circle(x,y,2.1,'#c6ff28');
 }
 c.restore();
}
// A broad, light penumbra in flight tightens into a contact shadow.
function shadow(){
 const h=clamp((floor-b.y)/(floor-R),0,1);
 c.save();c.translate(b.x,floor+R+1);
 c.scale(R*(.91+.36*h),R*(.125+.1*h));
 const ink=c.createRadialGradient(0,0,0,0,0,1);
 ink.addColorStop(0,'rgba(5,89,76,'+(.26-.16*h)+')');
 ink.addColorStop(1,'rgba(5,89,76,0)');
 circle(0,0,1,ink);
 c.restore();
}
// Echo the floor ripples briefly at each side contact.
function sideRipple(){
 if(!wallHit)return;
 const t=(clock-wallHit.time)/.46;
 if(t>=1){wallHit=null;return}
 c.save();
 c.translate(wallHit.x,wallHit.y);
 c.strokeStyle='#087769';c.lineWidth=.8;
 for(let j=1;j<=3;j++){
   const a=(.25+1.08*(1-(1-t)**2))*R*j/3;
   c.globalAlpha=.5*(1-t)**2*fade;
   c.beginPath();c.ellipse(0,0,a*.14,a,0,0,tau);c.stroke();
 }
 c.restore();
}
function draw(){
 c.clearRect(-bleed,0,W+2*bleed,H);
 const idle=mode==='idle',returning=mode==='returning';
 const hideReset=idle||returning||!!drag;
 if(reset.hidden!==hideReset)reset.hidden=hideReset;
 const showing=guide&&(idle||mode==='hold');
 const aiming=drag&&(drag.moved||drag.caught);
 if(stage.dataset.mode!==mode)stage.dataset.mode=mode;
 shadow();sideRipple();
 for(const m of showing?guide.hits:marks){
  const age=Math.max(0,clock-m.time);
  c.save();c.translate(m.x,floor+R);
  c.globalAlpha=showing?m.opacity*(aiming ? .6 : 1):fade*Math.max(0,1-age*.93);
  // Keep the ellipses within the projected floor, including at the walls.
  const spread=clamp(W/505,.65,1)*(showing?1:Math.min(1.3,.18+age*3));
  const radius=Math.min(2.32*R*spread,.96*Math.min(m.x,W-m.x),13/.119);
  for(let j=1;j<=5;j++){
    const a=radius*(j*.42+.22)/2.32;
    c.beginPath();c.ellipse(0,0,a,a*.119,0,0,tau);c.strokeStyle='rgba(0,149,144,'+(.79-.105*j)+')';c.lineWidth=.8;c.stroke();
  }
  circle(0,0,Math.max(2.5,R*.109),'#b3f900');c.restore();
 }
 if(showing){
   dotted(guide.points,aiming ? .56 : 1);
   // At full charge the path stays fixed while the shell keeps turning.
   const phase=b.a-guide.points[0].a;
   if(!aiming)for(const {p,r,alpha} of guide.echoes)globe({...p,a:p.a+phase},r,alpha,true);
 }else if(history.length){
   // Once released, only ink the path actually travelled.
   dotted(history,.9*fade);
   for(const p of ghosts)globe(p,R*.93,fade*Math.max(0,.32-(clock-p.time)*.91),true);
 }
 globe(b,R);
 if(drag?.charge>0)drawCharge(drag.charge);
 if(drag&&drag.id!=='keyboard'){
   const scale=Math.min(1,(R-3)/(Math.hypot(drag.dx,drag.dy)||1));
   const x=b.x-drag.dx*scale,y=b.y-drag.dy*scale;
   circle(x,y,4.4,'#005b48');circle(x,y,3,'#c6ff28');
 }
 ball.style.transform='translate('+(b.x-R-6)+'px,'+(b.y-R-6)+'px)';
 hint.hidden=!idle;
 if(idle){
   hint.style.left=(W<530?Math.max(49,b.x-6):b.x-53)+'px';
   hint.style.top=(b.y+R+9)+'px';
 }
 reset.classList.toggle('near-ball',b.x>W-R-78&&b.y<R+40);
}
function stop(){
 cancelAnimationFrame(frame);frame=0;last=0;acc=0;
 wallHit=null;discovery.hidden=true;
}
function clearGrip(){
 const d=drag;
 drag=null;
 if(!d)return;
 cancelAnimationFrame(d.raf);
 if(d.id!=='keyboard'&&ball.hasPointerCapture(d.id))ball.releasePointerCapture(d.id);
}
function home(){
 stop();clock=0;fade=1;clearGrip();mode='idle';b=startBall();preview();draw();
}
function returnHome(){
 if(mode==='idle'||mode==='returning')return;
 if(reduced.matches){home();return}
 const from=sample(b),to=startBall(),started=performance.now();
 const duration=265+180*Math.abs(to.x-from.x)/W;
 const lift=Math.min(20,Math.max(0,Math.min(from.y,to.y)-R),Math.abs(from.x-to.x)*.12);
 const turn=Math.atan2(Math.sin(to.a-from.a),Math.cos(to.a-from.a));
 stop();clearGrip();mode='returning';guide=null;
 function glide(now){
   const t=clamp((now-started)/duration,0,1);
   if(t>=1){home();return}
   const u=ease(t);
   b.x=from.x+(to.x-from.x)*u;
   b.y=from.y+(to.y-from.y)*u-lift*4*u*(1-u);
   b.a=from.a+turn*u;
   fade=Math.min(fade,1-ease(Math.min(1,t*2.5)));
   draw();frame=requestAnimationFrame(glide);
 }
 glide(started);
}
function recordWall(p){
 if(!reduced.matches)wallHit={x:p.x===R?0:W,y:clamp(p.y,R,floor),time:clock};
}
function resize(){
 const rect=stage.getBoundingClientRect();
 if(rect.width<50||rect.height<70||(W===rect.width&&H===rect.height))return;
 W=rect.width;H=rect.height;const ratio=Math.min(3,window.devicePixelRatio||1);
 canvas.width=Math.round((W+2*bleed)*ratio);canvas.height=Math.round(H*ratio);
 c.setTransform(ratio,0,0,ratio,bleed*ratio,0);
 R=clamp(W*.037,22,39);G=H*4.4;floor=H-14-R;
 const face=portrait.getBoundingClientRect();
 openingBoost=fitOpening(face.left+face.width/2-rect.left);
 ball.style.width=ball.style.height=(R*2+12)+'px';home();
}
function tick(ms){
 // Integrate elapsed time in fixed steps, even if painting is slow.
 // Cap long gaps (e.g. a hidden tab) so a single frame can't skip a full throw.
 acc+=clamp((ms-last)/1000,0,.5);last=ms;
 while(acc>=dt){
  clock+=dt;acc-=dt;
  step(b,dt,p=>{marks.push(sample(p));if(marks.length>7)marks.shift()},recordWall);
  history.push(sample(b));
  if(history.length>2400)history.shift();
  if(settled(b))break;
  if(!ghosts.length||clock-ghosts.at(-1).time>.065)ghosts.push(sample(b));
  if(ghosts.length>5)ghosts.shift();
 }
 if(settled(b)){
   b.vx=b.vy=b.spin=0;
   mode='rest';guide=null;
   // Keep the ball live during the fade. Stop drawing once the ink is gone.
   const end=clock;
   function dry(now){
     clock=end+Math.max(0,now-ms)/1000;
     fade=reduced.matches?0:1-ease(clamp((clock-end)/.68,0,1));
     if(!fade){history=[];ghosts=[];marks=[];frame=0}
     else frame=requestAnimationFrame(dry);
     draw();
   }
   dry(ms);return;
 }
 draw();frame=requestAnimationFrame(tick);
}
function launch({vx,vy,spin},charged=false){
 guide=null;
 stop();clock=0;fade=1;history=[sample(b)];marks=[];ghosts=[];mode='moving';
 // Reveal on release, before collisions can change the spin or direction.
 if(charged&&vx*spin<0){
   discovery.classList.toggle('from-left',b.x<W/2);
   discovery.hidden=false;
 }
 b.vx=vx;b.vy=vy;b.spin=spin;last=performance.now();frame=requestAnimationFrame(tick);draw();
}
function tap(){
 if(mode==='idle'||mode==='rest')launch(guide?.launch||{...baseShot(b),spin:0});
}
function point(e,rect=stage.getBoundingClientRect()){
 return {x:e.clientX-rect.left,y:e.clientY-rect.top,t:e.timeStamp};
}
function spinGrip(d,time){
 const ms=Math.max(0,time-d.start.t);
 const active=Math.max(0,ms-chargeDelay);
 const amount=chargeAt(ms);
 // Integrate the incoming rotation plus the extra linear ramp. A catch
 // absorbs translation, without reversing an already turning sphere.
 const added=(d.maxSpin-d.incoming)*amount;
 b.spin=d.incoming+added;
 b.a=(d.angle+(d.incoming*ms+added*(active-.5*Math.min(active,holdMs-chargeDelay)))/1000)%tau;
 d.charge=amount;
}
function inHand(d,time){
 if(d.moved)carry(d,time);
 else spinGrip(d,time);
 if(!d.moved&&!d.caught){
   if(d.charge>0&&guide?.charge!==d.charge)guide=trace(shot(d.base,d.charge,d.opening),d.charge);
   return;
 }
 const v=releaseState(d,time);
 const old=guide?.launch;
 if(d.dirty||!old||old.vx!==v.vx||old.vy!==v.vy||old.spin!==v.spin){
   guide=trace(v,d.charge,true);
   d.dirty=false;
 }
}
function beginGrip(id,p){
 const caught=mode==='moving';
 const base=baseShot(b);
 const incoming=caught?b.spin:0;
 const full=spinAt(base.vx,1);
 const maxSpin=incoming?Math.sign(incoming)*Math.max(Math.abs(full),Math.abs(incoming)):full;
 const grip={id,dx:b.x-p.x,dy:b.y-p.y,start:p,events:[p],moved:false,angle:b.a,charge:0,
             base,opening:mode==='idle',caught,incoming,maxSpin,shift:false,raf:0};
 if(mode!=='idle')guide=null;
 stop();drag=grip;mode='hold';history=[];marks=[];ghosts=[];
 b.vx=b.vy=0;
 inHand(grip,p.t);draw();
 function charge(now){
   if(drag!==grip)return;
   const time=Math.max(now,grip.events.at(-1).t);
   const previous=guide;
   inHand(grip,time);
   if(b.spin||previous!==guide)draw();
   // A stationary, uncharged drag can sleep until the next movement.
   grip.raf=grip.moved&&!b.spin&&time-grip.events.at(-1).t>=throwWindow
     ? 0 : requestAnimationFrame(charge);
 }
 grip.wake=()=>{if(!grip.raf)grip.raf=requestAnimationFrame(charge)};
 grip.wake();
}
function releaseGrip(time){
 const d=drag;
 if(d.moved)carry(d,time);
 else spinGrip(d,time);
 const launchState=releaseState(d,time);
 clearGrip();launch(launchState,d.charge>0);
}
ball.addEventListener('pointerdown',e=>{
 if(drag||e.button!==0||e.isPrimary===false)return;
 e.preventDefault();ball.setPointerCapture(e.pointerId);
 beginGrip(e.pointerId,point(e));
});
// Freeze the signed angular speed at the first intentional movement.
// Translation does not apply a second torque to an already spinning sphere.
function carry(d,time){
 b.a=(d.lockedAngle+d.lockedSpin*(time-d.lockedAt)/1000)%tau;
 b.spin=d.lockedSpin;
}
const throwWindow=80;
function throwVelocity(events,time){
 const last=events.at(-1);
 if(time-last.t>=throwWindow)return {vx:0,vy:0};
 // Exponentially weight recent motion, including still time before release.
 // Integrating each segment's weight avoids bias from variable event rates.
 let dx=0,dy=0,weight=0;
 const w=t=>Math.exp((t-time)/23);
 for(let i=events.length-1;i>0;i--){
   const a=events[i-1],z=events[i];
   if(z.t<=time-throwWindow)break;
   const span=Math.max(1,z.t-a.t);
   const factor=w(z.t)-w(Math.max(time-throwWindow,z.t-span));
   dx+=factor*(z.x-a.x)/span;
   dy+=factor*(z.y-a.y)/span;
   weight+=factor;
 }
 weight+=1-w(last.t);
 if(!weight)return {vx:0,vy:0};
 const gain=1000/weight;
 // One limit for the vector preserves diagonal throws.
 const scale=Math.min(gain,Math.min(W*1.55,H*4.5)/Math.max(1e-9,Math.hypot(dx,dy)));
 return {vx:dx*scale,vy:dy*scale};
}
// Preview and release always use the same gesture and the same spin.
function releaseState(d,time){
 if(!d.moved)return d.caught?{vx:0,vy:0,spin:b.spin}:shot(d.base,d.charge,d.opening);
 const {vx,vy}=throwVelocity(d.events,time);
 if(d.charge||d.caught)return {vx,vy,spin:d.lockedSpin};
 const scale=1/Math.max(1,Math.hypot(d.dx,d.dy)/R);
 const spin=2.5*scale*(d.dy*vx-d.dx*vy)/(R*R);
 return {vx,vy,spin:d.shift?0:spin};
}
function track(d,p,threshold){
 if(!d.moved){
   if(Math.hypot(p.x-d.start.x,p.y-d.start.y)<threshold)return;
   spinGrip(d,p.t);
   d.lockedAt=p.t;d.lockedAngle=b.a;d.lockedSpin=b.spin;
   d.moved=true;guide=null;

   // Exclude the stationary charging period from the first stroke sample.
   d.events=[{...d.start,t:Math.max(d.start.t,p.t-32)}];
 }
 const prev=d.events.at(-1);
 if(p.x!==prev.x||p.y!==prev.y){
   // Restart the estimate after a pause. Pointer events are silent at rest.
   if(p.t-prev.t>throwWindow)d.events=[{...prev,t:p.t-24}];
   if(p.t===prev.t&&d.events.length>1)d.events.pop();
   d.events.push(p);
   while(d.events.length>2&&d.events[1].t<=p.t-throwWindow)d.events.shift();
   d.dirty=true;
 }
 b.x=clamp(p.x+d.dx,R,W-R);
 b.y=clamp(p.y+d.dy,R,floor);
}
function move(e){
 const d=drag;
 if(!d||e.pointerId!==d.id)return;
 const threshold=e.pointerType==='touch'?8:4;
 const rect=stage.getBoundingClientRect();
 for(const sample of e.getCoalescedEvents?.()||[])track(d,point(sample,rect),threshold);
 track(d,point(e,rect),threshold);
 d.shift=e.shiftKey;
 if(d.moved)d.wake();
}
ball.onpointermove=move;
ball.onpointerup=e=>{
 if(!drag||e.pointerId!==drag.id)return;
 move(e);releaseGrip(e.timeStamp);
};
ball.onpointercancel=ball.onlostpointercapture=e=>{if(drag&&e.pointerId===drag.id){clearGrip();launch({vx:0,vy:0,spin:b.spin})}};
ball.oncontextmenu=e=>{if(drag)e.preventDefault()};
ball.onclick=e=>{if(e.detail===0&&!drag)tap()};
 // A missed catch must not redirect a moving ball.
 // The ball handles pointerup itself; ignore clicks bubbling from either button.
 stage.onclick=e=>{
   if(drag||e.target.closest('button'))return;
   tap();
 };
ball.onkeydown=e=>{
 if(e.key!==' '||e.ctrlKey||e.altKey||e.metaKey)return;
 e.preventDefault();
 if(!e.repeat&&!drag)beginGrip('keyboard',{x:b.x,y:b.y,t:e.timeStamp});
};
ball.onkeyup=e=>{
 if(e.key!==' ')return;
 e.preventDefault();
 if(drag?.id==='keyboard')releaseGrip(e.timeStamp);
};
ball.onblur=()=>{if(drag?.id==='keyboard')home()};
reset.onclick=()=>{returnHome();ball.focus({preventScroll:true})};
document.addEventListener('keydown',e=>{
 if(e.ctrlKey||e.metaKey||e.altKey||document.querySelector('dialog[open]'))return;
 if(!e.repeat&&(e.key.toLowerCase()==='r'||e.key==='Escape')){const onReset=e.target===reset;returnHome();if(onReset)ball.focus({preventScroll:true});}
 if(e.target!==ball||drag||!e.key.startsWith('Arrow'))return;
 e.preventDefault();stop();mode='rest';guide=null;history=[];marks=[];ghosts=[];
 b.vx=b.vy=b.spin=0;
 b.x=clamp(b.x+({ArrowLeft:-15,ArrowRight:15}[e.key]||0),R,W-R);
 b.y=clamp(b.y+({ArrowUp:-12,ArrowDown:12}[e.key]||0),R,floor);
 draw();
});
resize();new ResizeObserver(resize).observe(stage);
})();
