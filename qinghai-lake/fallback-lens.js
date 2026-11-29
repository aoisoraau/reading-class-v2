/* Pinhole camera sampling independently photographed stations. A six-face
   panorama covers every direction. Forward views retain their detail plates. */
(() => {
  'use strict';
  const stops=[-2.6,-1.3,0,2.275,4.55];
  const folders=['back/','back-mid/','','front-mid/','front/'];
  const plates = [
    {name:'tilt-low',pitch:-.62,fov:92}, {name:'tilt-high',pitch:.52,fov:92},
    {name:'near',pitch:-.39,fov:24}, {name:'far',pitch:.012,fov:22},
    {name:'up',pitch:.23,fov:45}, {name:'down',pitch:-.46,fov:56},
    {name:'overview',pitch:-.152,fov:46}
  ];
  const clamp=(x,lo,hi)=>Math.max(lo,Math.min(hi,x));
  function create(canvas,{assetBase='views/',onReady,getMotionPlate}={}) {
    const ctx=canvas.getContext('2d',{alpha:true});
    const base=new URL(assetBase.endsWith('/')?assetBase:assetBase+'/',document.baseURI);
    const cache=new Map(), buffers=[document.createElement('canvas'),document.createElement('canvas')];
    const cubePixels=new Map();
    let rayMap=null,videoRays=null,videoOut=null;
    let request=null,frame=0,dead=false,ready=null,staticKey='';
    const videoLayer=document.createElement('canvas'),vg=videoLayer.getContext('2d');
    let video=null,videoTimer=0;
    const videoEvents=['loadeddata','seeked','playing','pause','ended','emptied'];
    function detach(){
      clearTimeout(videoTimer);videoTimer=0;
      if(video)videoEvents.forEach(e=>video.removeEventListener(e,schedule));
      video=null;
    }
    function status(v){if(v!==ready){ready=v;onReady?.(v)}}
    function schedule(){if(!dead&&!frame)frame=requestAnimationFrame(draw)}
    function plateAt(index,plate){
      const key=folders[index]+plate.name+'.jpg';
      if(!cache.has(key)){
        const image=new Image(),entry={image,loaded:false};cache.set(key,entry);
        image.onload=()=>{if(dead)return;entry.loaded=true;staticKey='';schedule()};
        image.onerror=()=>{if(!dead)schedule()};
        image.src=new URL(key+'?v=lateral-meadow-1',base).href;
      }
      const entry=cache.get(key);return entry.loaded?entry.image:null;
    }
    // Map the two horizontal edges of a destination strip onto the plate.
    // The exact centre scanline sets its horizontal scale; at two pixels high
    // the residual within-strip error is smaller than one display pixel.
    function mapper(plate,img,pitch,tan,h,w,partial=false){
      const delta=pitch-plate.pitch,cs=Math.cos(delta),sn=Math.sin(delta);
      const focal=img.height/(2*Math.tan(plate.fov*Math.PI/360));
      const destToPlate=(y)=>{
        const v=(1-2*y/h)*tan,depth=cs-v*sn;
        return [img.height*.5-focal*(sn+cs*v)/depth,focal*w/h*tan/depth,depth];
      };
      return (y,dy)=>{
        const a=destToPlate(y),b=destToPlate(y+dy),middle=destToPlate(y+dy*.5);
        const left=img.width*.5-middle[1],top=a[0],height=b[0]-top;
        if(a[2]<=0||b[2]<=0||height<=0)return null;
        if(partial)return b[0]<=0||top>=img.height?null:[left,top,2*middle[1],height];
        if(left<-.02||top<-.02||b[0]>img.height+.02)return null;
        return [Math.max(0,left),Math.max(0,top),Math.min(img.width,2*middle[1]),height];
      };
    }
    // Rays use camera-local right/up/forward coordinates at zero azimuth.
    // Iterate by addition across each scanline instead of trigonometry per pixel.
    function eachRay(w,h,pitch,yaw,fov,visit){
      const sy=Math.sin(yaw),cy=Math.cos(yaw),sp=Math.sin(pitch),cp=Math.cos(pitch);
      const step=2*Math.tan(fov*Math.PI/360)/h;
      const left=(.5-w*.5)*step;
      for(let j=0,pos=0;j<h;j++){
        const up=(h*.5-j-.5)*step,depth=cp-up*sp,y=sp+up*cp;
        let x=left*cy+depth*sy,z=depth*cy-left*sy;
        for(let i=0;i<w;i++,pos++,x+=step*cy,z-=step*sy)visit(pos,x,y,z);
      }
    }
    function directions(w,h,pitch,yaw,fov,faceSize){
      const key=[w,h,pitch,yaw,fov,faceSize].join();
      if(rayMap?.key===key)return rayMap;
      const uv=new Uint32Array(w*h),frac=new Uint8Array(w*h);
      eachRay(w,h,pitch,yaw,fov,(i,x,y,z)=>{
        let face,r,u,d;
        const ax=Math.abs(x),ay=Math.abs(y),az=Math.abs(z);
        if(az>=ax&&az>=ay){face=z>=0?0:2;r=z>=0?x:-x;u=y;d=az}
        else if(ax>=ay){face=x>=0?1:3;r=x>=0?-z:z;u=y;d=ax}
        else{face=y>=0?4:5;r=x;u=y>=0?-z:z;d=ay}
        const sx=clamp((.5+.5*r/d)*faceSize-.5,0,faceSize-1.001);
        const ty=clamp((.5-.5*u/d)*faceSize-.5,0,faceSize-1.001);
        const ix=sx|0,iy=ty|0;
        uv[i]=((face/3|0)*faceSize+iy)*faceSize*3+(face%3)*faceSize+ix;
        frac[i]=((sx-ix)*16|0)|(((ty-iy)*16|0)<<4);
      });
      return rayMap={key,uv,frac};
    }
    function mixPixel(a,b,t){
      const rb=(((a&0xff00ff)*(16-t)+(b&0xff00ff)*t)>>4)&0xff00ff;
      const g=(((a&0xff00)*(16-t)+(b&0xff00)*t)>>4)&0xff00;
      return (0xff000000|rb|g)>>>0;
    }
    function sphereStop(dest,index,w,h,pitch,yaw,fov){
      let pixels=cubePixels.get(index);
      if(!pixels){
        const source=plateAt(index,{name:'panorama'});if(!source)return false;
        const tile=document.createElement('canvas');tile.width=source.width;tile.height=source.height;
        const tg=tile.getContext('2d',{willReadFrequently:true});tg.drawImage(source,0,0);
        const rgba=tg.getImageData(0,0,tile.width,tile.height);
        pixels={rgba:new Uint32Array(rgba.data.buffer),stride:tile.width};
        cache.delete(folders[index]+'panorama.jpg');
        tile.width=tile.height=1;
      }
      // Only two readback arrays are required for a station blend. Discard the
      // decoded HTML image once its pixels have been copied.
      cubePixels.delete(index);cubePixels.set(index,pixels);
      while(cubePixels.size>2)cubePixels.delete(cubePixels.keys().next().value);
      const {uv,frac}=directions(w,h,pitch,yaw,fov,pixels.stride/3);
      if(dest.width!==w||dest.height!==h){dest.width=w;dest.height=h}
      const g=dest.getContext('2d'),out=g.createImageData(w,h),rgba=new Uint32Array(out.data.buffer);
      const src=pixels.rgba,stride=pixels.stride;
      for(let i=0;i<rgba.length;i++){
        const k=uv[i],fx=frac[i]&15,fy=frac[i]>>4;
        rgba[i]=mixPixel(mixPixel(src[k],src[k+1],fx),mixPixel(src[k+stride],src[k+stride+1],fx),fy);
      }
      g.putImageData(out,0,0);return true;
    }
    function paintStop(dest,index,w,h,pitch,fov,yaw){
      if(Math.abs(yaw)>.000001)return sphereStop(dest,index,w,h,pitch,yaw,fov);
      const low=plateAt(index,plates[0]),high=plateAt(index,plates[1]);
      if(!low||!high)return false;
      if(dest.width!==w||dest.height!==h){dest.width=w;dest.height=h}
      const g=dest.getContext('2d'),tan=Math.tan(fov*Math.PI/360);
      g.imageSmoothingEnabled=true;g.imageSmoothingQuality='medium';g.clearRect(0,0,w,h);
      const entries=[[plates[0],low],[plates[1],high]];
      // Add a narrower source only when it can cover the complete destination.
      // A single source covers all rows, avoiding abrupt detail seams on birds.
      const narrow=plates.slice(2).filter(p=>Math.abs(p.pitch-pitch)<.42 && p.fov>=fov*.92)
        .sort((a,b)=>a.fov-b.fov);
      for(const p of narrow){
        const img=plateAt(index,p);if(!img)continue;
        const map=mapper(p,img,pitch,tan,h,w);
        if(map(0,1)&&map(h-1,1)){entries.splice(0,entries.length,[p,img]);break}
      }
      const maps=entries.map(([p,img])=>mapper(p,img,pitch,tan,h,w));
      for(let y=0;y<h;y+=2){
        const dy=Math.min(2,h-y),a=maps[0](y,dy);
        const b=maps.length>1?maps[1](y,dy):null;
        if(!a&&!b)return false;
        const drawRow=(idx,src,alpha)=>{g.globalAlpha=alpha;g.drawImage(entries[idx][1],...src,0,y,w,dy)};
        if(a)drawRow(0,a,1);
        if(b){
          const elevation=pitch+Math.atan((1-(2*y+dy)/h)*tan);
          const u=clamp((elevation+.16)/.22,0,1);
          drawRow(1,b,a?u*u*(3-2*u):1);
        }
      }
      g.globalAlpha=1;return true;
    }
    let painted='';
    function angledMotion(pitch,yaw,fov,w,h,plate,sw,sh){
      const key=[pitch,yaw,fov,w,h,plate.name,sw,sh].join();
      if(videoRays?.key!==key){
        const cp=Math.cos(plate.pitch),sp=Math.sin(plate.pitch);
        const focal=sh/(2*Math.tan(plate.fov*Math.PI/360)),uv=new Int32Array(w*h);
        uv.fill(-1);
        eachRay(w,h,pitch,yaw,fov,(i,x,y,z)=>{
          const d=z*cp+y*sp;if(d<=0)return;
          const sx=sw*.5+focal*x/d,sy=sh*.5-focal*(y*cp-z*sp)/d;
          if(sx>=0&&sx<sw&&sy>=0&&sy<sh)uv[i]=(sy|0)*sw+(sx|0);
        });
        videoRays={key,uv};
      }
      if(!videoOut)videoOut=document.createElement('canvas');
      if(videoOut.width!==w||videoOut.height!==h){videoOut.width=w;videoOut.height=h}
      const g=videoOut.getContext('2d'),out=g.createImageData(w,h),dst=new Uint32Array(out.data.buffer);
      const raw=vg.getImageData(0,0,sw,sh),src=new Uint32Array(raw.data.buffer),ids=videoRays.uv;
      for(let i=0;i<ids.length;i++)if(ids[i]>=0)dst[i]=src[ids[i]];
      g.putImageData(out,0,0);ctx.drawImage(videoOut,0,0);
    }
    function motionOverlay(station,pitch,fov,w,h,yaw){
      const state=station>=stops[4]-.005?getMotionPlate?.():null;
      const plate=state&&plates.find(p=>p.name===state.name&&['down','near'].includes(p.name));
      const next=plate?state.image:null;
      if(next!==video){detach();video=next;if(video)videoEvents.forEach(e=>video.addEventListener(e,schedule))}
      clearTimeout(videoTimer);videoTimer=0;
      if(!video||video.readyState<2||!video.videoWidth||!video.videoHeight)return;
      const sw=Math.min(video.videoWidth,1440),sh=Math.round(sw*video.videoHeight/video.videoWidth);
      if(videoLayer.width!==sw||videoLayer.height!==sh){videoLayer.width=sw;videoLayer.height=sh}
      vg.globalCompositeOperation='copy';vg.drawImage(video,0,0,sw,sh);
      vg.globalCompositeOperation='destination-in';
      for(const gradient of [vg.createLinearGradient(0,0,sw,0),vg.createLinearGradient(0,0,0,sh)]){
        gradient.addColorStop(0,'transparent');gradient.addColorStop(.035,'black');
        gradient.addColorStop(.965,'black');gradient.addColorStop(1,'transparent');
        vg.fillStyle=gradient;vg.fillRect(0,0,sw,sh);
      }
      if(Math.abs(yaw)>.000001)angledMotion(pitch,yaw,fov,w,h,plate,sw,sh);
      else{
        const map=mapper(plate,videoLayer,pitch,Math.tan(fov*Math.PI/360),h,w,true);
        for(let y=0;y<h;y+=2){
          const dh=Math.min(2,h-y),source=map(y,dh);
          if(source)ctx.drawImage(videoLayer,...source,0,y,w,dh);
        }
      }
      if(!video.paused&&!video.ended&&!document.hidden)videoTimer=setTimeout(schedule,70);
    }
    function draw(){
      frame=0;if(dead||!request||!ctx)return;
      const {station,pitch,fov,yaw}=request;
      const own=canvas.getBoundingClientRect();
      const rect=own.width&&own.height?own:canvas.parentElement.getBoundingClientRect();
      if(!rect.width||!rect.height)return;
      const scale=Math.min(1,1280/rect.width,1080/rect.height);
      const w=Math.max(1,Math.round(rect.width*scale)),h=Math.max(1,Math.round(rect.height*scale));
      const upper=stops.findIndex(v=>v>=station),lower=station===stops[upper]?upper:Math.max(0,upper-1);
      const mix=lower===upper?0:(station-stops[lower])/(stops[upper]-stops[lower]);
      const key=[station,pitch,fov,yaw,w,h].join();
      if(staticKey!==key){
        const one=paintStop(buffers[0],lower,w,h,pitch,fov,yaw);
        const two=!mix||paintStop(buffers[1],upper,w,h,pitch,fov,yaw);
        if(!one||!two){detach();status(false);return}
        staticKey=key;
      }
      if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h}
      ctx.globalAlpha=1;ctx.drawImage(buffers[0],0,0);
      if(mix){ctx.globalAlpha=mix;ctx.drawImage(buffers[1],0,0);ctx.globalAlpha=1}
      motionOverlay(station,pitch,fov,w,h,yaw);
      painted=[station,pitch,fov,yaw].join();status(true);
    }
    const observer=new ResizeObserver(schedule);observer.observe(canvas);
    document.addEventListener('visibilitychange',schedule);
    return {
      update({station,pitch,fov,yaw=0}){
        if(dead||![station,pitch,fov,yaw].every(Number.isFinite))return;
        request={station:clamp(station,-2.6,4.55),pitch:clamp(pitch,-.78,.58),fov:clamp(fov,18,62),yaw:clamp(yaw,-Math.PI/3,Math.PI/3)};
        schedule();
      },
      snapshot(){
        if(request){cancelAnimationFrame(frame);draw()}
        if(!ready||!request||painted!==[request.station,request.pitch,request.fov,request.yaw].join())return null;
        const thumb=document.createElement('canvas');thumb.width=208;thumb.height=Math.max(1,Math.round(208*canvas.height/canvas.width));
        thumb.getContext('2d').drawImage(canvas,0,0,thumb.width,thumb.height);
        return thumb.toDataURL('image/jpeg',.82);
      },
      dispose(){dead=true;detach();document.removeEventListener('visibilitychange',schedule);observer.disconnect();cancelAnimationFrame(frame);cache.clear();cubePixels.clear();rayMap=videoRays=videoOut=null;request=null}
    };
  }
  window.QinghaiFallbackLens={create};
})();
