'use strict';
(() => {
  const style = new URLSearchParams(location.search).get('portrait');
  if (!['light','mesh','facets'].includes(style)) return;
  const photo = document.querySelector('.photo');
  const svg = document.createElementNS('http://www.w3.org/2000/svg','svg');
  svg.setAttribute('viewBox','0 0 240 240');
  svg.setAttribute('aria-hidden','true');
  svg.classList.add('portrait-paper');
  photo.prepend(svg);

  // Fixed Delaunay mesh, culled behind the portrait. Z only influences shading.
  const points = [
    [262,114,6],[258,166,4],[232,202,4],[159,251,10],[105,256,-10],[69,256,-6],
    [24,221,3],[-7,181,-2],[-16,145,-1],[-19,97,9],[-8,51,-10],[24,10,-5],
    [60,-10,-12],[107,-19,-12],[158,-18,7],[198,7,10],[230,41,-12],[256,69,-3],
    [166,115,4],[227,123,7],[181,188,-8],[67,141,-12],[204,63,9],[142,196,-2],
    [96,19,7],[48,99,-5],[122,40,-3],[105,221,5],[51,170,-11],[207,166,11],
    [172,40,11],[137,11,4],[33,59,5],[200,95,-6],[78,47,7],[162,77,8],
    [161,153,6],[25,134,0]
  ];
  const triangles = [
    [32,10,11],[10,32,9],[32,25,9],[28,6,7],[1,19,0],[29,19,1],
    [19,17,0],[19,33,17],[19,18,33],[19,29,18],[29,2,20],[2,29,1],
    [34,32,11],[32,34,25],[33,22,17],[5,27,4],[27,3,4],[3,27,23],
    [36,29,20],[29,36,18],[8,37,7],[37,28,7],[37,8,9],[25,37,9],
    [22,16,17],[16,22,15],[18,35,33],[35,22,33],[37,21,28],[21,37,25],
    [12,34,11],[12,24,34],[24,12,13],[31,13,14],[31,24,13],[22,30,15],
    [35,30,22],[15,30,14],[30,31,14],[30,26,31],[31,26,24]
  ];
  const unit = (x,y,z) => {
    const d = Math.hypot(x,y,z);
    return [x/d,y/d,z/d];
  };
  const edges = new Set();
  const faces = triangles.map(ids => {
    const [[x,y,z],[u,v,w],[r,s,t]] = ids.map(i => points[i]);
    const nx = (v-y)*(t-z)-(w-z)*(s-y);
    const ny = (w-z)*(r-x)-(u-x)*(t-z);
    const nz = (u-x)*(s-y)-(v-y)*(r-x);
    const path = document.createElementNS(svg.namespaceURI,'path');
    path.setAttribute('d','M'+x+' '+y+'L'+u+' '+v+' '+r+' '+s+'Z');
    svg.append(path);
    if (style==='mesh') ids.forEach((a,i) => {
      const b = ids[(i+1)%3];
      const pair = [Math.min(a,b),Math.max(a,b)].map(j => points[j].slice(0,2).join(' '));
      edges.add('M'+pair.join('L'));
    });
    return {path, normal:unit(nx,ny,nz), cx:(x+u+r)/360-1, cy:(y+v+s)/360-1};
  });
  if (style==='mesh') {
    const wire = document.createElementNS(svg.namespaceURI,'path');
    wire.setAttribute('d',[...edges].join(''));
    wire.setAttribute('fill','none');
    wire.setAttribute('stroke','#007660');
    wire.setAttribute('stroke-width','.85');
    wire.setAttribute('stroke-opacity','.42');
    svg.append(wire);
  }

  function draw(x,y,amount) {
    svg.style.opacity = style==='mesh' ? amount : 1;
    if (style==='mesh' && !amount) return;
    for (const {path,normal:[a,b,c],cx,cy} of faces) {
      const [lx,ly,lz] = unit(x-cx*.48,y-cy*.48,1.03);
      const diffuse = a*lx+b*ly+c*lz;
      const [hx,hy,hz] = unit(lx,ly,lz+1);
      const specular = Math.pow(Math.max(0,a*hx+b*hy+c*hz),22);
      const value = (diffuse-.70)*(.24+amount*.14)+specular*(.08+amount*.16);
      path.setAttribute('fill', value>0 ? '#ffffff' : '#068772');
      const opacity = value>0 ? Math.min(.65,value*3.1) : Math.min(.20,-value);
      path.setAttribute('fill-opacity', (opacity*(style==='mesh' ? .42 : 1)).toFixed(3));
    }
  }
  const rest = [-.46,-.64,0];
  draw(...rest);
  if (style==='facets') return;

  photo.classList.add('lit-portrait');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let current=rest, target=rest, frame=0, last=0;
  function animate(now) {
    const k = 1-Math.exp(-Math.min(50,now-last)/(target===rest ? 105 : 65));
    last=now;
    current=current.map((v,i) => v+k*(target[i]-v));
    const done=current.every((v,i) => Math.abs(v-target[i])<.002);
    if (done || reduced.matches) current=target;
    draw(...current);
    frame=current===target ? 0 : requestAnimationFrame(animate);
  }
  function aim(next) {
    target=next;
    if (!frame) {
      last=performance.now();
      frame=requestAnimationFrame(animate);
    }
  }
  function point(e) {
    if (e.pointerType==='touch' && !e.buttons) return;
    if (reduced.matches) return aim([rest[0],rest[1],1]);
    const box=photo.getBoundingClientRect();
    aim([2.8*((e.clientX-box.left)/box.width-.5),2.8*((e.clientY-box.top)/box.height-.5),1]);
  }
  for (const event of ['pointerenter','pointerdown','pointermove']) photo.addEventListener(event,point);
  for (const event of ['pointerleave','pointercancel']) photo.addEventListener(event,()=>aim(rest));
  photo.addEventListener('pointerup',e=>{ if (e.pointerType!=='mouse') aim(rest); });
  window.addEventListener('blur',()=>aim(rest));
})();
