/* Vertical drag sets the bearing of the eye; pinch and wheel change only the lens. */
window.bindQinghaiLens = function(surface, read, write) {
  const points = new Map();
  let start;
  function measure() {
    const [a,b] = points.values();
    if (!a || points.size > 2) return null;
    return {y:b ? (a.y+b.y)/2 : a.y, span:b ? Math.hypot(b.x-a.x,b.y-a.y) : 0};
  }
  function rebase() {
    const gesture = measure();
    start = gesture && {...gesture,...read(),active:false};
  }
  function scaleLens(fov, factor) {
    return Math.atan(Math.tan(fov*Math.PI/360)*factor)*360/Math.PI;
  }
  surface.addEventListener('pointerdown',event=>{
    if(event.button!==0) return;
    points.set(event.pointerId,{x:event.clientX,y:event.clientY});
    surface.setPointerCapture(event.pointerId);
    rebase();
  });
  surface.addEventListener('pointermove',event=>{
    if(!points.has(event.pointerId)||!start) return;
    points.set(event.pointerId,{x:event.clientX,y:event.clientY});
    const now=measure();
    if(!now)return;
    const dy=start.y-now.y;
    if(!start.active && Math.abs(dy)<3 && Math.abs(now.span-start.span)<4)return;
    start.active=true;
    const pitch=start.pitch+2*Math.atan(dy*Math.tan(start.fov*Math.PI/360)/surface.clientHeight);
    const fov=now.span>1&&start.span>1?scaleLens(start.fov,start.span/now.span):start.fov;
    write(pitch,fov);
  });
  function release(event) {
    if(points.delete(event.pointerId))rebase();
  }
  for(const name of ['pointerup','pointercancel','lostpointercapture'])surface.addEventListener(name,release);
  surface.addEventListener('wheel',event=>{
    if(!event.deltaY)return;
    event.preventDefault();
    const {pitch,fov}=read();
    const unit=event.deltaMode===1?16:event.deltaMode===2?surface.clientHeight:1;
    const logScale=Math.max(-.4,Math.min(.4,event.deltaY*unit*(event.ctrlKey ? .010 : .0015)));
    write(pitch,scaleLens(fov,Math.exp(logScale)));
  },{passive:false});
  window.addEventListener('blur',()=>{points.clear();start=null});
};
