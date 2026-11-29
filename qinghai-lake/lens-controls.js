/* Drag changes the gaze from the same spot; pinch and wheel change only the lens. */
window.bindQinghaiLens = function(surface, read, write, onTap) {
  const points = new Map();
  let start,tap;
  function measure() {
    const [a,b] = points.values();
    if (!a || points.size > 2) return null;
    return {x:b?(a.x+b.x)/2:a.x,y:b?(a.y+b.y)/2:a.y,span:b?Math.hypot(b.x-a.x,b.y-a.y):0};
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
    tap=points.size===0?{pointerId:event.pointerId,x:event.clientX,y:event.clientY}:null;
    points.set(event.pointerId,{x:event.clientX,y:event.clientY});
    surface.setPointerCapture(event.pointerId);
    rebase();
  });
  surface.addEventListener('pointermove',event=>{
    if(!points.has(event.pointerId)||!start) return;
    points.set(event.pointerId,{x:event.clientX,y:event.clientY});
    const now=measure();
    if(!now)return;
    const dx=now.x-start.x,dy=start.y-now.y;
    if(!start.active && Math.hypot(dx,dy)<3 && Math.abs(now.span-start.span)<4)return;
    tap=null;
    start.active=true;
    const step=Math.tan(start.fov*Math.PI/360)/surface.clientHeight;
    const pitch=start.pitch+2*Math.atan(dy*step);
    const yaw=(start.yaw||0)+2*Math.atan(dx*step);
    const fov=now.span>1&&start.span>1?scaleLens(start.fov,start.span/now.span):start.fov;
    write(pitch,fov,yaw);
  });
  function release(event) {
    if(event.type==='pointerup' && tap?.pointerId===event.pointerId && Math.hypot(event.clientX-tap.x,event.clientY-tap.y)<4)onTap?.(event);
    if(tap?.pointerId===event.pointerId)tap=null;
    if(points.delete(event.pointerId))rebase();
  }
  for(const name of ['pointerup','pointercancel','lostpointercapture'])surface.addEventListener(name,release);
  surface.addEventListener('wheel',event=>{
    if(!event.deltaY)return;
    event.preventDefault();
    const {pitch,fov,yaw}=read();
    const unit=event.deltaMode===1?16:event.deltaMode===2?surface.clientHeight:1;
    const logScale=Math.max(-.4,Math.min(.4,event.deltaY*unit*(event.ctrlKey ? .010 : .0015)));
    write(pitch,scaleLens(fov,Math.exp(logScale)),yaw);
  },{passive:false});
  window.addEventListener('blur',()=>{points.clear();start=null;tap=null});
};
