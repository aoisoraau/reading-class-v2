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
    let epoch=0, timer=0;
    function clear() {
      epoch++;clearTimeout(timer);
      label.classList.remove('visible');
    }
    async function reveal(event) {
      clear();
      const ticket=epoch,rect=surface.getBoundingClientRect();
      const x=event.clientX-rect.left,y=event.clientY-rect.top;
      const point={u:x/rect.width,v:y/rect.height,aspect:rect.width/rect.height,height:rect.height,paddingPx:event.pointerType==='touch'?9:3};
      let key;
      try {
        const view=lookup();
        if(!view)return;
        if(view.native)key=await view.native.subjectAt(point);
        else {
          const photo=photoPoint(point,view);
          if(photo)key=await window.QinghaiScene.stillSubjectAt(photo);
        }
      } catch {return}
      if(epoch!==ticket || !words[key])return;
      label.textContent=words[key];
      const half=label.offsetWidth/2, h=label.offsetHeight;
      label.style.left=Math.max(half+8,Math.min(rect.width-half-8,x))+'px';
      label.style.top=Math.max(8,Math.min(rect.height-h-8,y>h+40?y-h-13:y+18))+'px';
      label.classList.add('visible');
      timer=setTimeout(clear,2900);
    }
    surface.addEventListener('pointerdown',clear);
    window.addEventListener('resize',clear);
    return {clear,reveal};
  };
})();
