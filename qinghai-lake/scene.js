/* Qinghai Lake, an original fixed-viewpoint landscape. */
(() => {
  const engine = new URL('vendor/three.module.js', document.currentScript.src).href;
  const meadowURL=new URL("meadow.js?v=20261129g",document.currentScript.src).href;
  const wildlifeURL=new URL("wildlife.js?v=20261129g",document.currentScript.src).href;
  const finishURL=new URL("oil-finish.js",document.currentScript.src).href;
  const shoreURL=new URL("shore-paint.jpg",document.currentScript.src).href;
  const bedURL=new URL("lakebed-paint.jpg",document.currentScript.src).href;
  const rockURL=new URL("mountain-paint.jpg",document.currentScript.src).href;
  const skyURL=new URL("lake-sky.jpg",document.currentScript.src).href;
  const clamp = (v,a,b) => Math.min(b,Math.max(a,v));
  const shots = {grass:[-5,.3,0],fish:[1.50,-.62,-.60],lake:[0,0,-43],road:[18,3.5,-47],cloud:[-12,14,-35],birds:[-3.6,2.05,-10.8]};
  function mount(canvas, options={}) {
    const listeners=[], pointers=new Map();
    let ended=false, scene, camera, renderer, finish, animateWorld, observer, frame=0;
    let heading=0,pitch=-.11, zoom=1, chosen=null,previousPinch=0;
    const motionPreference=matchMedia('(prefers-reduced-motion: reduce)');
    let playing=!motionPreference.matches, previousMotionFrame=null;
    function setMotionPlaying(value){
      playing=Boolean(value);previousMotionFrame=null;options.onMotionChange?.(playing);
    }
    const motionChanged=()=>setMotionPlaying(!motionPreference.matches);
    const visibilityChanged=()=>{previousMotionFrame=null;};
    motionPreference.addEventListener('change',motionChanged);
    document.addEventListener('visibilitychange',visibilityChanged);
    listeners.push(()=>motionPreference.removeEventListener('change',motionChanged),
      ()=>document.removeEventListener('visibilitychange',visibilityChanged));
    options.onMotionChange?.(playing);
    function event(name, fn, opts) { canvas.addEventListener(name,fn,opts);listeners.push(()=>canvas.removeEventListener(name,fn,opts)); }
    function changeZoom(value) {zoom=clamp(value,.75,5);options.onZoom?.(Number(zoom.toFixed(2)));}
    function aim(id){
      if (!shots[id]) return;
      const [x,y,z]=shots[id];
      heading=Math.atan2(x,4-z); pitch=Math.atan2(y-2.6,Math.hypot(x,4-z));
      chosen=id; changeZoom(({grass:3.15,fish:2.15,birds:2.1,cloud:1.65,road:2.5,lake:1.13})[id]);options.onLook?.(id);
    }
    let oldTouch=canvas.style.touchAction;
    canvas.style.touchAction='none';
    const span=()=>{let [a,b]=pointers.values();return a&&b?Math.hypot(a.x-b.x,a.y-b.y):0;};
    event('pointerdown',e=>{pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});canvas.setPointerCapture(e.pointerId);previousPinch=span();});
    event('pointermove',e=>{
      const p=pointers.get(e.pointerId);if(!p)return;
      let dx=e.clientX-p.x,dy=e.clientY-p.y;p.x=e.clientX;p.y=e.clientY;
      if(pointers.size===2){const dist=span();if(previousPinch>0)changeZoom(zoom*dist/previousPinch);previousPinch=dist;}
      else if(pointers.size===1){heading-=dx*.004/zoom;pitch=clamp(pitch+dy*.004/zoom,-1.46,1.28);if(dx||dy){
        let best=chosen,score=-Infinity;
        for(const [id,[x,y,z]] of Object.entries(shots)){
          const yaw=Math.atan2(x,4-z),p=Math.atan2(y-2.6,Math.hypot(x,4-z));
          const dot=Math.sin(pitch)*Math.sin(p)+Math.cos(pitch)*Math.cos(p)*Math.cos(heading-yaw)+(id===chosen ? .012 : 0);
          if(dot>score){best=id;score=dot;}
        }
        if(best!==chosen){chosen=best;options.onLook?.(best);}
      }}
    });
    for(const e of ['pointerup','pointercancel','lostpointercapture'])event(e,v=>{pointers.delete(v.pointerId);previousPinch=span();});
    event('wheel',e=>{e.preventDefault();changeZoom(zoom*Math.exp(-e.deltaY*.0015));},{passive:false});
    const api={
      setMotionPlaying,
      lookAt:aim,
      snapshot(){
        if(!renderer||!scene||!camera||ended)return null;
        try{
          camera.rotation.set(pitch,-heading,0,'YXZ');
          camera.fov=2*Math.atan(Math.tan(61*Math.PI/360)/zoom)*180/Math.PI;
          camera.updateProjectionMatrix();finish.render();
          const thumb=document.createElement('canvas');thumb.width=208;thumb.height=Math.max(1,Math.round(208/camera.aspect));
          thumb.getContext('2d').drawImage(canvas,0,0,thumb.width,thumb.height);
          return thumb.toDataURL('image/jpeg',.83);
        }catch{return null;}
      },
      zoomBy(factor){if(factor>0&&Number.isFinite(factor))changeZoom(zoom*factor);},
      reset(){heading=0;pitch=-.11;chosen=null;changeZoom(1);options.onLook?.(null);},
      dispose(){ended=true;cancelAnimationFrame(frame);observer?.disconnect();listeners.forEach(f=>f());canvas.style.touchAction=oldTouch;
        const geometries=new Set(),materials=new Set(),textures=new Set();
        scene?.traverse(o=>{if(o.geometry)geometries.add(o.geometry);if(o.material)for(const m of [].concat(o.material)){materials.add(m);if(m.map)textures.add(m.map);}});
        geometries.forEach(g=>g.dispose());materials.forEach(m=>m.dispose());textures.forEach(t=>t.dispose());finish?.dispose();renderer?.dispose();}
    };
    Promise.all([import(engine),import(meadowURL),import(wildlifeURL),import(finishURL)]).then(([T,{addMeadow},{addWildlife},{createOilFinish}])=>{
      if(ended)return;
      renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:false,powerPreference:'low-power'});
      renderer.setPixelRatio(Math.min(devicePixelRatio||1,1.6));
      scene=new T.Scene();camera=new T.PerspectiveCamera(61,1,.08,200);
      camera.position.set(0,2.6,4);camera.rotation.order='YXZ';
      const surface=build(T,scene),life=addWildlife(T,scene),meadow=addMeadow(T,scene);animateWorld=t=>{surface(t);life(t);meadow(t);};finish=createOilFinish(T,renderer,scene,camera);
      function size(){let w=canvas.clientWidth||640,h=canvas.clientHeight||480;renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();}
      observer=new ResizeObserver(size);observer.observe(canvas);size();
      let ready=false,last=-100,worldTime=0;
      function draw(now){if(ended)return;frame=requestAnimationFrame(draw);if(now-last<32)return;
        // Keep the last composition when reduced motion is requested. Turning
        // motion back on resumes at the same instant, including after tab sleep.
        if(playing&&!document.hidden){
          if(previousMotionFrame!==null)worldTime+=(now-previousMotionFrame)*.001;
          previousMotionFrame=now;
        }else previousMotionFrame=null;
        last=now;
        camera.rotation.set(pitch,-heading,0,'YXZ');
        camera.fov=2*Math.atan(Math.tan(61*Math.PI/360)/zoom)*180/Math.PI;camera.updateProjectionMatrix();
        animateWorld(worldTime);finish.render();
        if(!ready){ready=true;options.onReady?.();}
      }draw(0);
    }).catch(error=>{if(!ended)options.onError?.(error);});
    return api;
  }
  function build(T,scene){
    let key=87321;const rnd=()=>((key=(Math.imul(key,1664525)+1013904223)>>>0)/4294967296);
    const between=(a,b)=>a+(b-a)*rnd(), pick=a=>a[Math.floor(rnd()*a.length)];
    const V=(x,y,z)=>new T.Vector3(x,y,z);
    scene.fog=new T.FogExp2(0xb9d8dc,.0068);
    scene.add(new T.HemisphereLight(0xfff8e1,0xb8c6b1,1.66));
    const sun=new T.DirectionalLight(0xffe7bb,1.95);sun.position.set(-24,34,13);scene.add(sun);
    function pigment(colors,strokes=1700){
      const canvas=document.createElement('canvas');canvas.width=canvas.height=256;const c=canvas.getContext('2d');
      c.fillStyle=colors[0];c.fillRect(0,0,256,256);
      for(let n=0;n<strokes;n++){let x=between(-12,256),y=between(-2,256),w=between(3,18),h=between(.4,3.5);
        c.fillStyle=pick(colors);c.globalAlpha=between(.2,.72);c.beginPath();c.moveTo(x,y);c.quadraticCurveTo(x+w*.7,y-h*2,x+w,y-h);c.quadraticCurveTo(x+w*.36,y+h,x,y);c.fill();
      }
      const tex=new T.CanvasTexture(canvas);tex.colorSpace=T.SRGBColorSpace;tex.wrapS=tex.wrapT=T.RepeatWrapping;return tex;
    }
    function paint(colors,repeat=1){let map=pigment(colors);map.repeat.set(repeat,repeat);return new T.MeshStandardMaterial({map,roughness:1,side:T.DoubleSide});}
    function matte(c){return new T.MeshStandardMaterial({color:c,roughness:.95,side:T.DoubleSide});}
    function mesh(g,m,parent=scene){const o=new T.Mesh(g,m);parent.add(o);return o;}
    const ball=new T.SphereGeometry(1,14,10), rugged=new T.IcosahedronGeometry(1,1);
    function oval(parent,x,y,z,a,b,c,material,geo=ball){let o=mesh(geo,material,parent);o.position.set(x,y,z);o.scale.set(a,b,c);return o;}
    function tube(parent,points,width,mat){return mesh(new T.TubeGeometry(new T.CatmullRomCurve3(points.map(p=>V(...p))),Math.max(8,points.length*4),width,5,false),mat,parent);}
    function strip(points,mat,uvScale=1){
      let pos=[],uv=[],idx=[];points.forEach((pair,i)=>{for(const p of pair){pos.push(...p);uv.push(p[0]*uvScale,p[2]*uvScale+p[1]*uvScale*.7);}
        if(i){let s=i*2;idx.push(s-2,s-1,s,s-1,s+1,s);}});
      const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(idx);g.computeVertexNormals();return mesh(g,mat);
    }
    const skyCanvas=document.createElement('canvas');skyCanvas.width=1024;skyCanvas.height=512;
    const sky=skyCanvas.getContext('2d'),gr=sky.createLinearGradient(0,0,0,512);
    gr.addColorStop(0,'#366da7');gr.addColorStop(.32,'#73acc6');gr.addColorStop(.53,'#dce4d6');gr.addColorStop(1,'#d8ded2');sky.fillStyle=gr;sky.fillRect(0,0,1024,512);
    for(let i=0;i<12500;i++){sky.globalAlpha=.065;sky.fillStyle=pick(['#fff7d9','#6094bd','#afdadf']);sky.fillRect(rnd()*1024,rnd()*340,between(2,19),between(.5,2));}
    const skyTexture=new T.CanvasTexture(skyCanvas);skyTexture.colorSpace=T.SRGBColorSpace;
    const dome=mesh(new T.SphereGeometry(148,64,36),new T.MeshBasicMaterial({map:skyTexture,side:T.BackSide,fog:false}));
    dome.rotation.y=1.25;dome.position.copy(V(0,2.6,4));
    const waterClock={value:0};
    // The base panorama remains visible beyond the bounds of the shore painting,
    // notably when students tilt up and zoom into a cloud.
    dome.material.onBeforeCompile=shader=>{
      shader.uniforms.skyClock=waterClock;
      shader.vertexShader='varying float skyElevation;\n'+shader.vertexShader.replace('#include <project_vertex>',
        '#include <project_vertex>\nskyElevation=normalize(transformed).y;');
      shader.fragmentShader='varying float skyElevation;uniform float skyClock;\n'+shader.fragmentShader.replace('#include <map_fragment>',`
        float skyMask=smoothstep(.13,.29,skyElevation);
        vec2 windUv=vMapUv;
        // A longitude shift moves cloud paint continuously around the panorama.
        windUv.x=fract(windUv.x+skyMask*skyClock*.00092);
        windUv.y+=skyMask*.0014*(sin(14.*windUv.x+.14*skyClock)-sin(14.*vMapUv.x));
        diffuseColor*=texture2D(map,windUv);`);
    };
    const paintedSky=new T.TextureLoader().load(skyURL,tex=>{
      tex.colorSpace=T.SRGBColorSpace;dome.material.map=tex;dome.material.needsUpdate=true;skyTexture.dispose();
      // Wrap the close water detail with mirrored edges, keeping the shore and fish in geometry.
      const tile=document.createElement('canvas');tile.width=tile.height=512;
      const ctx=tile.getContext('2d'),img=tex.image;
      ctx.drawImage(img,img.width*.12,img.height*.74,img.width*.35,img.height*.23,0,0,512,512);
      const wt=new T.CanvasTexture(tile);wt.wrapS=wt.wrapT=T.MirroredRepeatWrapping;wt.repeat.set(33,36);wt.colorSpace=T.SRGBColorSpace;
      water.map.dispose();water.map=wt;water.needsUpdate=true;
    });
    const mtn=[
      paint(['#8a858a','#858292','#bbb3a0','#908e99']),
      paint(['#786b65','#908479','#716b72','#a29082']),
      paint(['#64544e','#806a58','#99826a','#655d58'])];
    for(let layer=0;layer<3;layer++){
      const rad=99-layer*15, rings=[],N=260;
      for(let band=0;band<7;band++){const u=band/6,row=[];
        for(let i=0;i<=N;i++){
          const a=i/N*Math.PI*2,crest=3.4+(2-layer*.35)*(1+Math.sin(a*7+layer*.8))+2*Math.cos(a*11+layer)+Math.abs(Math.sin(a*19+.6))*1.95+(2-layer)*2.3;
          const relief=Math.sin(a*33+u*4.5)*.7+Math.cos(a*54-u*4)*.42;
          const r=rad-14*(1-u)+Math.sin(a*17+u*2)*(1-u)*2.4;
          row.push([Math.sin(a)*r,-.68+crest*Math.pow(u,.82)+relief*Math.sin(Math.PI*u),Math.cos(a)*r]);}
        rings.push(row);}
      for(let band=0;band<6;band++)strip(rings[band].map((p,i)=>[p,rings[band+1][i]]),mtn[layer],.17);
    }
    const road=paint(['#9ea4a8','#c2c4be','#acb0ae','#afb3b1']);
    const hillside=paint(['#88735f','#927e69','#aa9075','#846c5b']);
    new T.TextureLoader().load(rockURL,texture=>{
      texture.colorSpace=T.SRGBColorSpace;texture.wrapS=texture.wrapT=T.MirroredRepeatWrapping;texture.repeat.set(.48,.49);
      const tints=['#c7c8d2','#c9c4c4','#cac1b5','#c6b79d'];
      [...mtn,hillside].forEach((m,i)=>{m.map.dispose();m.map=texture;m.color.set(tints[i]);m.needsUpdate=true;});
    });
    function slope(x,z){const v=clamp((-z-30)/29,0,1);return -.56+v*v*(6.5+1.2*Math.sin(x*.17))+.25*v*Math.sin(x*.61+z*.57);}
    for(let iz=0;iz<22;iz++){let pairs=[];for(let j=0;j<=90;j++){const x=-65+j*1.45,z=-30-iz*1.22;
      pairs.push([[x,slope(x,z),z],[x,slope(x,z-1.22),z-1.22]]);}strip(pairs,hillside,.19);}
    let roadway=[];for(let i=0;i<=180;i++){
      const u=i/180,x=3+u*23+Math.sin(u*12)*6.8,z=-35-u*20;
      const dx=23+81.6*Math.cos(u*12),dz=-20,length=Math.hypot(dx,dz),w=.52-u*.32;
      const nx=-dz/length*w,nz=dx/length*w;
      roadway.push([[x-nx,slope(x-nx,z-nz)+.24,z-nz],[x+nx,slope(x+nx,z+nz)+.24,z+nz]]);
    }
    strip(roadway,road,.5);
    const water=paint(['#236b91','#3385a6','#65a9b4','#23759a','#8fbdb7','#4085a7'],24);
    water.transparent=true;water.depthWrite=false;
    water.onBeforeCompile=shader=>{
      shader.uniforms.waterClock=waterClock;
      shader.vertexShader='varying vec3 lakeWorld;\n'+shader.vertexShader.replace('#include <worldpos_vertex>','#include <worldpos_vertex>\nlakeWorld=(modelMatrix*vec4(transformed,1.)).xyz;');
      shader.fragmentShader='varying vec3 lakeWorld;uniform float waterClock;\n'+shader.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
        vec2 p=lakeWorld.xz;float shallow=1.-smoothstep(2.7,6.6,length((p-vec2(1.15,-.3))*vec2(.85,1.)));
        float ripple=sin(p.y*13.+p.x*2.4+2.0*sin(p.x*3.7+p.y*3.1)+1.35*cos(p.x*2.47-p.y*1.43-waterClock*.31)+waterClock*.82);
        float crest=smoothstep(.92,.998,ripple)*(.04+.96*smoothstep(.05,.9,sin(p.x*5.4+p.y*1.3-waterClock*.65)));
        float small=smoothstep(.85,.995,sin(p.y*51.+p.x*8.5+sin(p.x*7.-waterClock*.2)));
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.20,.42,.49)+diffuseColor.rgb*.27,shallow*.85);
        diffuseColor.rgb+=vec3(.19,.22,.19)*(crest+.28*small)*shallow;
        diffuseColor.a=mix(1.,.14+.22*crest+.045*small,shallow);`);
    };
    const lake=mesh(new T.PlaneGeometry(240,240),water);lake.rotation.x=-Math.PI/2;lake.position.y=-.03;
    const floorMat=paint(['#53695b','#726f54','#769289','#af9d73']);
    const bottom=new T.TextureLoader().load(bedURL,tex=>{tex.colorSpace=T.SRGBColorSpace;tex.wrapS=tex.wrapT=T.MirroredRepeatWrapping;tex.repeat.set(3.2,4.9);floorMat.map.dispose();floorMat.map=tex;floorMat.color.set('#b6ccbe');floorMat.needsUpdate=true;});
    const floor=mesh(new T.PlaneGeometry(22,22),floorMat);floor.rotation.x=-Math.PI/2;floor.position.set(1,-1.14,0);
    const shore=z=>-2.6+.48*z+.48*Math.sin(z*.53);
    const grassMat=paint(['#8c9a51','#96a05c','#728649','#acac67','#778e52','#bcc183']);
    const earthMat=paint(['#bcaa74','#aaa07a','#d4c093','#ab9e75']);
    const land=[],beach=[];for(let z=-30;z<=42;z+=.5){const edge=shore(z);land.push([[-47,.25,z],[edge-.42,.18,z]]);beach.push([[edge-.42,.18,z],[edge+.25,-.43,z]]);}
    strip(land,grassMat,.52);strip(beach,earthMat,.55);
    // A painting registered to the original viewpoint supplies brushwork to the
    // visible terrain. Ray-to-image projection is independent of the live camera.
    const paintingCamera=new T.PerspectiveCamera(61,1400/760,.08,200);
    paintingCamera.position.set(0,2.6,4);paintingCamera.rotation.set(-.11,0,0,'YXZ');paintingCamera.updateMatrixWorld(true);
    const paintProjection=new T.Matrix4().multiplyMatrices(paintingCamera.projectionMatrix,paintingCamera.matrixWorldInverse);
    const targets=[...mtn.map(m=>[m,.95]),[road,.92],[hillside,.95],[grassMat,.85],[earthMat,.95],[water,.84],[floorMat,.82],[dome.material,.72]];
    new T.TextureLoader().load(shoreURL,painting=>{
      painting.colorSpace=T.SRGBColorSpace;painting.anisotropy=4;
      for(const [material,strength] of targets){
        const original=material.onBeforeCompile.bind(material),isWater=material===water,isSky=material===dome.material;
        material.onBeforeCompile=(shader,renderer)=>{
          original(shader,renderer);
          shader.uniforms.terrainPlate={value:painting};shader.uniforms.paintProjection={value:paintProjection};
          if(isSky||isWater)shader.uniforms.surfaceTime=waterClock;
          shader.vertexShader='uniform mat4 paintProjection;varying vec4 platePosition;varying vec3 plateWorld;\n'+shader.vertexShader.replace('#include <project_vertex>','#include <project_vertex>\nplateWorld=(modelMatrix*vec4(transformed,1.)).xyz;platePosition=paintProjection*vec4(plateWorld,1.);');
          const mixPaint=`
            vec2 puv=platePosition.xy/max(0.001,platePosition.w)*.5+.5;
            vec2 inset=min(puv,1.-puv);
            float inside=smoothstep(.003,.075,min(inset.x,inset.y))*step(.001,platePosition.w);
            vec2 paintUv=puv;
            ${isSky?`
              vec3 ray=normalize(plateWorld-vec3(0.,2.6,4.));
              float air=smoothstep(.13,.29,ray.y);
              // Backtrace a constant easterly angular drift. SphereGeometry's
              // increasing texture longitude is a positive rotation about Y.
              // A direction (w=0) projects without moving the reference camera.
              float angle=air*surfaceTime*(6.28318530718*.00092);
              float cs=cos(angle),sn=sin(angle);
              vec3 sourceRay=vec3(cs*ray.x+sn*ray.z,ray.y,cs*ray.z-sn*ray.x);
              vec4 sourceClip=paintProjection*vec4(sourceRay,0.);
              paintUv=.5+.5*sourceClip.xy/max(.001,sourceClip.w);
              vec2 skyInset=min(paintUv,1.-paintUv);
              inside=step(.001,sourceClip.w)*smoothstep(.003,.075,min(skyInset.x,skyInset.y));
            `:''}
            ${isWater?`
              vec2 wp=plateWorld.xz;
              float reach=length(wp-vec2(0.,4.));
              float flow=sin(wp.y*1.28+wp.x*.21-surfaceTime*1.38
                            +.91*sin(wp.x*.49+surfaceTime*.22));
              float crossWave=sin(wp.y*2.76-wp.x*.29-surfaceTime*1.85
                                 +sin(wp.x*.77+wp.y*.18));
              float distFade=1.-smoothstep(23.,70.,reach);
              paintUv+=vec2(flow*.0018+crossWave*.0007,flow*.0027+crossWave*.0012)*distFade;
            `:''}
            vec3 pigment=texture2D(terrainPlate,clamp(paintUv,0.,1.)).rgb;
            float weight=inside*${strength.toFixed(2)};
            ${isWater?'weight*=smoothstep(5.7,11.8,length((plateWorld.xz-vec2(1.15,-.3))*vec2(.85,1.)));':''}
            outgoingLight=mix(outgoingLight,pigment,weight);
            ${isWater?`
              // Scatter short warm/cool reflection strokes *after* the static
              // shoreline projection. The fish shallows keep their transparency.
              float packet=.5+.5*sin(wp.x*.61+wp.y*.21-surfaceTime*.39+
                                      1.6*sin(wp.x*.34+wp.y*.18));
              float shortCrest=smoothstep(.53,.99,.65*flow+.35*crossWave);
              float stroke=shortCrest*(.24+.76*smoothstep(.26,.87,packet));
              float depthMask=smoothstep(4.5,10.,length((wp-vec2(1.15,-.3))*vec2(.85,1.)));
              float broad=(.55*flow+.45*crossWave)*.065;
              outgoingLight*=1.+distFade*depthMask*broad;
              outgoingLight+=vec3(.068,.10,.102)*stroke*distFade*depthMask;
            `:''}
          `;
          shader.fragmentShader=(isSky?'uniform mat4 paintProjection;\n':'')+(isSky||isWater?'uniform float surfaceTime;\n':'')+'uniform sampler2D terrainPlate;varying vec4 platePosition;varying vec3 plateWorld;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',mixPaint+'\n#include <opaque_fragment>');
        };
        material.customProgramCacheKey=()=> 'qinghai-painted-'+(isWater?'water':isSky?'sky':'land')+'-'+strength;
        material.needsUpdate=true;
      }
    });
    const batches=new Map(),dummy=new T.Object3D();
    function dab(geom,mat,x,y,z,sx,sy,sz,rx=0,ry=0,rz=0){
      if(!batches.has(mat))batches.set(mat,new Map());const byMesh=batches.get(mat);
      if(!byMesh.has(geom))byMesh.set(geom,[]);
      dummy.position.set(x,y,z);dummy.rotation.set(rx,ry,rz);dummy.scale.set(sx,sy,sz);dummy.updateMatrix();byMesh.get(geom).push(dummy.matrix.clone());
    }
    const pebbleM=['#6c776d','#788475','#918878','#707b71','#918673'].map(matte);
    for(let i=0;i<82;i++){let x=between(-2,7),z=between(-5,4);if(x>shore(z)+.25){const size=between(.028,.073);dab(rugged,pick(pebbleM),x,-1.12,z,size*1.4,size*.62,size,between(0,.4),between(0,6),between(0,.3));}}
    for(const [mat,items] of batches){for(const [geo,matrices] of items){let inst=new T.InstancedMesh(geo,mat,matrices.length);matrices.forEach((m,i)=>inst.setMatrixAt(i,m));inst.computeBoundingSphere();scene.add(inst);}}
    return t=>{waterClock.value=t;};
  }
  window.QinghaiScene={mount};
})();




