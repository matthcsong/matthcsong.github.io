'use strict';
(()=>{
const green='#00654f',yellow='#c5ff26';
const poly=(p,fill,stroke=green,sw=1.15)=>'<polygon stroke-linejoin="round" stroke-width="'+sw+'" stroke="'+stroke+'" fill="'+fill+'" points="'+p.map(([x,y])=>x.toFixed(2)+','+y.toFixed(2)).join(' ')+'"/>';
const shift=([x,y],dx,dy)=>[x+dx,y+dy];
const dot=([x,y],r,c)=>'<circle cx="'+x+'" cy="'+y+'" r="'+r+'" fill="'+c+'"/>';
const defs='<defs><pattern id="hatch" width="4" height="4" patternUnits="userSpaceOnUse" patternTransform="rotate(40)"><path d="M0 0V4" stroke="#48af9c" stroke-width=".9"/></pattern><linearGradient id="glass" x1="0" y1="0" x2=".75" y2="1"><stop stop-color="#effefa" stop-opacity=".6"/><stop offset="1" stop-color="#6ce6db" stop-opacity=".68"/></linearGradient></defs>';
let arch=defs;
const pt=(i,r)=>[160-Math.cos(Math.PI*i/11)*r,124-Math.sin(Math.PI*i/11)*r*.84];
const back=([x,y])=>[160+(x-160)*.92,y-10];
arch+=poly([[7,136],[24,121],[295,121],[313,136]],'url(#hatch)','none');
for(let i=0;i<11;i++){
 const a=pt(i,118),b=pt(i+1,118),c=pt(i+1,86),d=pt(i,86);
 const l=i<5?d:c;
 arch+=poly([a,b,back(b),back(a)],i===5?'#e5ff7e':'#f3fffb');
 if(i<5||i>5)arch+=poly([c,d,back(d),back(c)],'#aff2e7');
 arch+=poly([a,b,c,d],i===5?yellow:'url(#glass)');
}
for(let i=1;i<11;i++)for(let r of [118,86])arch+=dot(pt(i,r),2.25,green);
for(let s of [-1,1]){
 let a=[160+s*124,119],b=[160+s*80,119],c=shift(b,0,15),d=shift(a,0,15);
 arch+=poly([a,b,c,d],'#edfffa')+poly([a,b,c,d],'url(#hatch)');
 arch+=poly([b,c,back(c),back(b)],'#c8f6ef');
}
document.querySelector('#arch').innerHTML=arch;
// Flour sack from Fig. 1. Merge each clavicle and toe segment into its
// neighbor at thumbnail scale. Poses follow the floursack rig in
// ShMonem/AST_MFEM. Joint locations are fitted to these two schematic
// silhouettes, guided by the neutral and raised-leg poses (frames 0, 27).
{
 const path=(d,fill='none',width=1.15)=>'<path d="'+d+'" fill="'+fill+'" stroke="'+green+'" stroke-linejoin="round" stroke-width="'+width+'"/>';
 const parent=[-1,0,1,2,3,0,5,6,6,8,6,10,0,12,13,14];
 function rig(joints) {
  let bones='',ends='';
  joints.forEach(([x,y],i)=>{
   const active=i>=1 && i<=4;
   const tone=part=>active ? part : '<g opacity="0.84">'+part+'</g>';
   const joint=(i===0 || i===6) ? 2.7 : [4,7,9,11,15].includes(i) ? 1.05 : 2;
   ends+=tone(dot([x,y],joint+.95,green)+dot([x,y],joint,active?yellow:'#f9fffc'));
   if(i===0)return;
   const start=joints[parent[i]],tip=[x,y],dx=x-start[0],dy=y-start[1];
   const length=Math.hypot(dx,dy),w=Math.min(3.7,length*.16);
   const shoulder=shift(start,dx*.29,dy*.29);
   const a=shift(shoulder,-dy*w/length,dx*w/length);
   const b=shift(shoulder,dy*w/length,-dx*w/length);
   bones+=tone(poly([start,a,tip,b],active?yellow:'#f5fffc','none')+
    poly([start,a,tip],active?'#a4e627':'#64c6ae','none')+
    poly([start,a,tip,b],'none',green,1.12));
  });
  return bones+ends;
 }
 const neutral=[[59,79],[80,80],[93,103],[96,116],[114,123],
  [59,57],[59,39],[59,28],[40,32],[22,17],[78,32],[98,14],
  [38,80],[24,103],[24,115],[8,122]];
 const lifted=[[55,78],[76,78],[100,78],[113,90],[131,87],
  [55,56],[55,39],[55,30],[36,34],[18,23],[74,31],[95,13],
  [34,80],[22,104],[21,116],[8,123]];
 // Paint the far seam, skeleton and translucent near surface in depth order.
 const optics=`<defs>
  <radialGradient id="skin-light" cx=".37" cy=".36" r=".61" fx=".28" fy=".32">
   <stop stop-color="#f6fffd" stop-opacity=".24"/>
   <stop offset=".49" stop-color="#aceee2" stop-opacity=".11"/>
   <stop offset=".79" stop-color="#48ddc3" stop-opacity=".18"/>
   <stop offset="1" stop-color="#199687" stop-opacity=".27"/>
  </radialGradient>
  <linearGradient id="skin-side" x1="0" x2=".95" y1=".7" y2=".2">
   <stop stop-color="#91e6d7" stop-opacity=".64"/>
   <stop offset=".65" stop-color="#aff2e7" stop-opacity=".52"/>
   <stop offset="1" stop-color="#f3fffd" stop-opacity=".32"/>
  </linearGradient>
  <linearGradient id="skin-rim" x1=".15" x2=".62" y1="0" y2="1">
   <stop stop-color="#fff" stop-opacity=".36"/>
   <stop offset="1" stop-color="#fff" stop-opacity="0"/>
  </linearGradient>
 </defs>`;
 const paint=(d,fill)=>'<path d="'+d+'" fill="'+fill+'"/>';
 const sack=(x,joints,{body,side,far,seam,light,folds})=>
  '<g transform="translate('+x+' 4)" stroke-linejoin="round">'+
  paint(body,'url(#glass)')+paint(side,'url(#skin-side)')+
  '<g opacity=".5" stroke-dasharray="3 2.75">'+path(far,'none',.94)+'</g>'+
  rig(joints)+paint(body,'url(#skin-light)')+
  '<g opacity=".7">'+path(seam,'none',1.02)+path(folds,'none',.85)+'</g>'+
  paint(light,'url(#skin-rim)')+path(body,'none',1.35)+'</g>';
 const stand=sack(23,neutral,{
  body:'M29 17 Q60 18 87 12 Q97 3 108 15 Q97 15 93 22 C94 48 111 66 110 91 Q110 106 101 114 Q115 116 122 126 Q107 129 96 124 L93 119 C69 110 50 107 28 118 L24 126 Q13 128 0 124 Q6 116 18 113 C-3 94 24 54 24 24 Q22 20 12 19 Q21 9 29 17Z',
  side:'M87 12 Q97 3 108 15 Q97 15 93 22 C94 48 111 66 110 91 Q110 106 101 114 L93 119 C108 83 79 65 84 21Z',
  far:'M29 17 C40 47 15 74 25 100 C52 85 78 89 107 105',
  seam:'M19 18 C31 17 31 25 54 24 Q70 23 84 19 Q91 13 101 13 M84 19 C79 65 108 83 93 119',
  folds:'M18 113 Q22 117 28 118 M93 119 Q98 115 101 114 M24 24 L31 29 M84 19 L93 22',
  light:'M30 32 C31 51 14 78 16 98 Q21 78 30 61 Q36 43 30 32Z M33 26 Q52 30 77 23 Q53 34 33 26Z M91 28 Q99 59 106 71 Q96 62 91 28Z'
 });
 const kick=sack(169,lifted,{
  body:'M27 23 Q57 21 79 12 Q89 1 105 14 Q91 15 87 22 Q86 44 99 53 Q119 63 117 82 Q126 86 139 81 Q131 99 112 95 L105 91 C84 106 48 99 26 119 L23 126 Q11 129 0 125 Q5 118 16 114 C1 98 18 56 21 31 Q19 27 9 26 Q16 16 27 23Z',
  side:'M79 12 Q89 1 105 14 Q91 15 87 22 Q86 44 99 53 Q119 63 117 82 L105 91 C110 67 73 63 76 21Z',
  far:'M27 23 C37 47 13 74 23 103 C46 83 89 88 116 74',
  seam:'M15 25 C26 23 28 31 47 27 Q67 24 76 20 Q84 12 98 12 M76 20 C73 63 110 67 105 91',
  folds:'M16 114 Q21 118 26 119 M105 91 Q109 86 117 82 M21 31 L28 34 M76 20 L87 22',
  light:'M26 37 C24 56 11 84 16 101 Q18 81 26 64 Q31 43 26 37Z M29 31 Q53 33 70 25 Q51 36 29 31Z M85 30 Q85 49 101 58 Q85 54 85 30Z'
 });
 const floor=poly([[7,136],[24,121],[295,121],[313,136]],'url(#hatch)','none');
 document.querySelector('#skinning').innerHTML=optics+floor+stand+kick;
}
})();
