/* Short quotations from the class edition, pp. 38–40. */
(() => {
  const words = Object.freeze({
    meadow: '綠茵茵的草灘', flower: '黃燦燦的油菜花', dew: '露珠',
    lake: '無邊無際的藍色湖水', mountain: '深褐色的山巒', road: '銀色的公路',
    sky: '一望無際的藍天', cloud: '朵朵白雲', swan: '潔白的天鵝',
    duck: '美麗的鳳頭潛鴨', lark: '歡快的雲雀', crane: '優雅的黑頸鶴', fish: '無憂無慮的魚兒'
  });
  const sample = document.createElement('canvas');
  sample.width = sample.height = 1;
  const pen = sample.getContext('2d', {willReadFrequently:true});

  function dimensions(image) {
    return [image.videoWidth || image.naturalWidth || image.width, image.videoHeight || image.naturalHeight || image.height];
  }
  function inMotionPlate(u,v,aspect,pose,video) {
    const plate = window.QinghaiScene.shots[video.dataset.view];
    if (!plate || !video.videoHeight) return false;
    const scale=Math.tan(pose.fov*Math.PI/360);
    const x=(2*u-1)*aspect*scale, y=(1-2*v)*scale;
    const forward=Math.cos(pose.pitch)-y*Math.sin(pose.pitch);
    const up=Math.sin(pose.pitch)+y*Math.cos(pose.pitch);
    const yaw=pose.yaw||0;
    const right=x*Math.cos(yaw)+forward*Math.sin(yaw), z=forward*Math.cos(yaw)-x*Math.sin(yaw);
    const depth=z*Math.cos(plate.pitch)+up*Math.sin(plate.pitch);
    const half=depth*Math.tan(plate.fov*Math.PI/360);
    return depth>0 && Math.abs(right)<half*video.videoWidth/video.videoHeight*.96 &&
      Math.abs(up*Math.cos(plate.pitch)-z*Math.sin(plate.pitch))<half*.96;
  }

  function photoPoint(point,view) {
    const {image,video,manual,pose,station}=view, [w,h]=dimensions(image);
    if(!w || !h) return null;
    let {u,v,aspect,height}=point;
    if(!manual) {
      // A preset fills the screen using object-fit:cover. Its cropping also
      // changes which part of the original photographic camera each tap hits.
      const scale=Math.max(aspect*height/w,height/h), displayHeight=h*scale;
      u=.5+(u-.5)*height*aspect/(w*scale);
      v=.5+(v-.5)*height/displayHeight;
      aspect=w/h;height=displayHeight;
    }
    pen.drawImage(image,Math.max(0,Math.min(w-2,u*w-1)),Math.max(0,Math.min(h-2,v*h-1)),2,2,0,0,1,1);
    const pixel=Array.from(pen.getImageData(0,0,1,1).data);
    const inClip=video?.readyState>=2 && (image===video || (manual && video.dataset.shot && inMotionPlate(u,v,aspect,pose,video)));
    // Each frame of the two 15-fps clips was painted 2/15 world-seconds apart.
    const time=inClip?(Math.min(179,Math.floor(video.currentTime*15))+1)*2/15:0;
    return {...point,u,v,aspect,height,...pose,station,time,pixel};
  }

  window.bindLakeWords=function(surface,label,lookup) {
    const contacts=new Set();
    const reduced=matchMedia('(prefers-reduced-motion: reduce)');
    let current=null, animation=null, epoch=0, frame=0, latest=null, pinching=false, tap=null, linger=0, ghost=null;
    function hide() {
      if(!current)return;
      current=null;
      const style=getComputedStyle(label);
      const opacity=style.opacity,transform=style.transform;
      animation?.cancel();
      label.classList.remove('visible');
      if(!reduced.matches)animation=label.animate([{opacity,transform},{opacity:0,transform}],{duration:160,easing:'ease-out'});
    }
    function fadePrevious() {
      ghost?.remove();
      if(!current || reduced.matches)return;
      const old=label.cloneNode(true), style=getComputedStyle(label);
      old.removeAttribute("id");old.removeAttribute("aria-live");old.setAttribute("aria-hidden","true");
      old.style.opacity=style.opacity;old.style.transform=style.transform;
      label.before(old);ghost=old;
      const fade=old.animate([{opacity:old.style.opacity},{opacity:0}],{duration:160,easing:"ease-out",fill:"forwards"});
      fade.onfinish=()=>{old.remove();if(ghost===old)ghost=null};
    }
    function clear() {
      clearTimeout(linger);linger=0;tap=null;
      epoch++;latest=null;cancelAnimationFrame(frame);frame=0;hide();
    }
    async function pick() {
      frame=0;
      const event=latest,ticket=epoch;
      const rect=surface.getBoundingClientRect();
      const x=event.clientX-rect.left,y=event.clientY-rect.top;
      const point={u:x/rect.width,v:y/rect.height,aspect:rect.width/rect.height,height:rect.height,paddingPx:event.pointerType==='touch'?9:3};
      let key;
      try {
        const view=lookup();
        if(view?.native)key=await view.native.subjectAt(point);
        else if(view){
          const photo=photoPoint(point,view);
          if(photo)key=await window.QinghaiScene.stillSubjectAt(photo);
        }
      } catch { /* A fallback image may still be loading. */ }
      if(epoch!==ticket)return;
      if(!words[key]){hide();return}
      const changed=current!==key;
      if(changed){fadePrevious();label.textContent=words[key]}
      const half=label.offsetWidth/2,h=label.offsetHeight;
      label.style.left=Math.max(half+8,Math.min(rect.width-half-8,x))+'px';
      label.style.top=Math.max(8,Math.min(rect.height-h-8,y>h+40?y-h-13:y+18))+'px';
      if(!changed)return;
      current=key;
      animation?.cancel();
      label.classList.add('visible');
      if(!reduced.matches)animation=label.animate([
        {opacity:0,transform:'translateX(calc(-50% + 14px))'},
        {opacity:1,transform:'translateX(-50%)'}
      ],{duration:650,easing:'ease-in-out'});
    }
    function inspect(event) {
      if(pinching || !surface.contains(document.elementFromPoint(event.clientX,event.clientY))){clear();return}
      if(event.pointerType!=='touch' && linger){clearTimeout(linger);linger=0}
      epoch++;latest=event;
      if(!frame)frame=requestAnimationFrame(pick);
    }
    surface.addEventListener('pointerdown',event=>{
      if(event.button!==0)return;
      clearTimeout(linger);linger=0;
      contacts.add(event.pointerId);
      tap=event.pointerType==="touch" && contacts.size===1 ? {id:event.pointerId,x:event.clientX,y:event.clientY}:null;
      if(contacts.size>1)pinching=true;
      inspect(event);
    });
    surface.addEventListener('pointermove',event=>{
      if(event.pointerType==='touch'&&!contacts.has(event.pointerId))return;
      if(tap && Math.hypot(event.clientX-tap.x,event.clientY-tap.y)>=4)tap=null;
      inspect(event);
    });
    function release(event) {
      if(!contacts.delete(event.pointerId))return;
      const suppress=pinching;
      if(!contacts.size)pinching=false;
      if(!suppress && event.type==='pointerup' && tap?.id===event.pointerId && Math.hypot(event.clientX-tap.x,event.clientY-tap.y)<4){
        tap=null;inspect(event);linger=setTimeout(clear,2000);return;
      }
      if(suppress||event.type!=='pointerup'||event.pointerType!=='mouse')clear();
      else inspect(event);
    }
    for(const type of ['pointerup','pointercancel','lostpointercapture'])surface.addEventListener(type,release);
    surface.addEventListener('pointerleave',event=>{if(event.pointerType!=='touch'||!linger)clear()});
    document.addEventListener('pointerdown',event=>{if(!surface.contains(event.target))clear()},true);
    for(const type of ['wheel','keydown'])surface.addEventListener(type,clear);
    window.addEventListener('resize',clear);
    window.addEventListener('blur',()=>{contacts.clear();pinching=false;clear()});
    function refresh(){if(latest && !frame)frame=requestAnimationFrame(pick)}
    return {clear,refresh};
  };
})();
