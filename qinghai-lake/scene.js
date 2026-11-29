/* Qinghai Lake, an original fixed-viewpoint landscape. */
(() => {
  const engine = new URL('vendor/three.module.js', document.currentScript.src).href;
  const subjectURL=new URL('subject-picker.js?v=subject1',document.currentScript.src).href;
  const animalPickerURL=new URL('wildlife-picking.js?v=subject1',document.currentScript.src).href;
  const meadowURL=new URL("meadow.js?v=pan-field2",document.currentScript.src).href;
  const wildlifeURL=new URL("wildlife.js?v=shore-birds2",document.currentScript.src).href;
  const finishURL=new URL("oil-finish.js",document.currentScript.src).href;
  const shoreURL=new URL("meadow-vista.jpg",document.currentScript.src).href;
  const bedURL=new URL("lakebed-paint.jpg",document.currentScript.src).href;
  const ridgeURL=new URL("ridge-profile.js?v=pan-basin2",document.currentScript.src).href;
  const rockURL=new URL("mountain-paint.jpg",document.currentScript.src).href;
  const skyURL=new URL("lake-sky.jpg",document.currentScript.src).href;
  const cloudURL=new URL("upper-cloud-oil.jpg",document.currentScript.src).href;
  const clamp = (v,a,b) => Math.min(b,Math.max(a,v));
  // The path follows one azimuth through the grass bank; optics are independent.
  const startX=-8.45,startZ=5.70,azimuth=Math.atan2(1,.48);
  const forwardX=Math.sin(azimuth),forwardZ=-Math.cos(azimuth);
  const pathMin=-2.60,pathMax=4.55,stride=.65;
  const bankAt=z=>-2.6+.48*z+.06*Math.sin(z*.36);
  function groundAt(x,z){
    // The mesh uses half-metre strips. Interpolate the bank edge exactly as drawn.
    const za=Math.floor(z*2)/2,zb=za+.5;
    const left=bankAt(za),right=bankAt(zb),edge=left+(right-left)*(z-za)*2-.42;
    return .18+.07*(edge-x)/(edge+47);
  }
  const opening={pitch:-.152,fov:46,yaw:0};
  const shots=Object.freeze({
    up:{pitch:.23,fov:45},down:{pitch:-.46,fov:56},
    far:{pitch:.012,fov:22},near:{pitch:-.39,fov:24}
  });
  function limitOptics(pitch,fov,yaw=0){
    return {pitch:clamp(pitch,-.78,.58),fov:clamp(fov,18,62),yaw:clamp(yaw,-Math.PI/3,Math.PI/3)};
  }
  function mount(canvas, options={}) {
    const listeners=[];
    let ended=false,scene,camera,renderer,finish,animateWorld,observer,frame=0,view=opening;
    let distance=0,velocity=0,goal=0,key=0,pressedAt=0,pressOrigin=0,gait=0,lastWalkFrame=null;
    let previousWalkCode='',distanceReported=Infinity;
    function publishWalk(force=false){
      const moving=key!==0&&Math.abs(goal-distance)>.001||Math.abs(velocity)>.003||Math.abs(goal-distance)>.002;
      const direction=moving?Math.sign(Math.abs(velocity)>.003?velocity:goal-distance):0;
      const canForward=distance<pathMax-.004,canBackward=distance>pathMin+.004;
      const code=[moving,direction,canForward,canBackward].join('/');
      if(force||previousWalkCode!==code||Math.abs(distance-distanceReported)>.16){
        options.onWalkState?.({moving,direction,canForward,canBackward,position:distance});
        previousWalkCode=code;distanceReported=distance;
      }
    }
    function stopImmediately(){key=0;velocity=0;goal=distance;lastWalkFrame=null;publishWalk(true);}
    function setWalkDirection(value){
      const dir=Math.sign(value);
      if(!Number.isFinite(dir)||dir===key)return;
      if(dir){
        key=dir;pressOrigin=distance;pressedAt=performance.now();goal=dir>0?pathMax:pathMin;
      }else{
        const tap=performance.now()-pressedAt<245;
        goal=clamp(tap?pressOrigin+key*stride:distance+velocity*Math.abs(velocity)/(2*6.8),pathMin,pathMax);
        key=0;
      }
      publishWalk(true);
    }
    function stepWalk(now){
      const dt=lastWalkFrame===null?0:Math.min(.35,Math.max(0,(now-lastWalkFrame)*.001));lastWalkFrame=now;
      const slices=Math.ceil(dt/(1/60));
      for(let i=0;i<slices;i++)advanceStep(dt/slices);
      publishWalk();
    }
    function advanceStep(dt){
      const remaining=goal-distance;
      if(!dt)return;
      if(Math.abs(remaining)<.0006&&Math.abs(velocity)<.015){velocity=0;distance=goal;return;}
      const direction=Math.sign(remaining);
      const speed=direction>0?1.11:.84;
      const target=direction*Math.min(speed,Math.sqrt(2*6.8*Math.abs(remaining)));
      const acceleration=velocity*target<0||Math.abs(target)<Math.abs(velocity)?6.8:4.0;
      const next=velocity+clamp(target-velocity,-acceleration*dt,acceleration*dt);
      const increment=(next+velocity)*.5*dt;
      const old=distance;
      if(increment*remaining>=0&&Math.abs(increment)>=Math.abs(remaining)){distance=goal;velocity=0;}
      else{distance=clamp(distance+increment,pathMin,pathMax);velocity=next;}
      gait+=Math.abs(distance-old)*Math.PI/stride;
    }
    function resetPosition(){distance=0;gait=0;stopImmediately();}
    const motionPreference=matchMedia('(prefers-reduced-motion: reduce)');
    let playing=!motionPreference.matches, previousMotionFrame=null;
    function setMotionPlaying(value){
      playing=Boolean(value);previousMotionFrame=null;options.onMotionChange?.(playing);
    }
    const motionChanged=()=>setMotionPlaying(!motionPreference.matches);
    const visibilityChanged=()=>{previousMotionFrame=null;if(document.hidden)stopImmediately();};
    window.addEventListener('blur',stopImmediately);listeners.push(()=>window.removeEventListener('blur',stopImmediately));
    motionPreference.addEventListener('change',motionChanged);
    document.addEventListener('visibilitychange',visibilityChanged);
    listeners.push(()=>motionPreference.removeEventListener('change',motionChanged),
      ()=>document.removeEventListener('visibilitychange',visibilityChanged));
    options.onMotionChange?.(playing);
    function applyView(){
      const amount=motionPreference.matches?0:Math.min(1,Math.abs(velocity)/.84);
      const sway=.027*Math.sin(gait)*amount,heel=.027*(.5-.5*Math.cos(2*gait))*amount;
      const x=startX+distance*forwardX+sway*Math.cos(azimuth),z=startZ+distance*forwardZ+sway*Math.sin(azimuth);
      camera.position.set(x,groundAt(x,z)+1.64+heel,z);
      camera.rotation.set(view.pitch,-azimuth-(view.yaw||0),0,'YXZ');
      camera.fov=view.fov;camera.updateProjectionMatrix();
    }
    function aim(id){
      if(!Object.hasOwn(shots,id))return;
      view={...shots[id],yaw:view.yaw||0};
      options.onLook?.(Math.abs(view.yaw)>.0001?'custom':id);
    }
    function setOptics(pitch,fov,yaw=view.yaw||0){
      if(![pitch,fov,yaw].every(Number.isFinite))return;
      view=limitOptics(pitch,fov,yaw);
      options.onLook?.('custom');
    }
    let pickSubject=null,samplePaint=null;
    const api={
      subjectAt(args){
        if(!pickSubject||!finish||ended)return null;
        applyView();finish.render();
        return pickSubject(camera,{...args,height:canvas.clientHeight,pixel:args.pixel||samplePaint(canvas,args.u,args.v)});
      },
      setMotionPlaying,setWalkDirection,resetPosition,stopWalking:stopImmediately,
      lookAt:aim,setOptics,getOptics:()=>({...view}),getPosition:()=>distance,
      snapshot(){
        if(!renderer||!scene||!camera||ended)return null;
        try{
          applyView();finish.render();
          const thumb=document.createElement('canvas');thumb.width=208;thumb.height=Math.max(1,Math.round(208/camera.aspect));
          thumb.getContext('2d').drawImage(canvas,0,0,thumb.width,thumb.height);
          return thumb.toDataURL('image/jpeg',.83);
        }catch{return null;}
      },
      reset(){view=opening;options.onLook?.(null);},
      dispose(){ended=true;cancelAnimationFrame(frame);observer?.disconnect();listeners.forEach(f=>f());
        const geometries=new Set(),materials=new Set(),textures=new Set();
        scene?.traverse(o=>{if(o.geometry)geometries.add(o.geometry);if(o.material)for(const m of [].concat(o.material)){materials.add(m);if(m.map)textures.add(m.map);}});
        geometries.forEach(g=>g.dispose());materials.forEach(m=>m.dispose());textures.forEach(t=>t.dispose());finish?.dispose();renderer?.dispose();}
    };
    Promise.all([import(engine),import(meadowURL),import(wildlifeURL),import(finishURL),import(subjectURL)]).then(([T,{addMeadow},{addWildlife},{createOilFinish},subjectModule])=>{
      if(ended)return;
      renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:false,powerPreference:'low-power'});
      renderer.setPixelRatio(Math.min(devicePixelRatio||1,1.6));
      scene=new T.Scene();camera=new T.PerspectiveCamera(61,1,.08,200);
      camera.rotation.order='YXZ';applyView();publishWalk(true);
      let vistaLoaded=false;const surface=build(T,scene,()=>{vistaLoaded=true;}),life=addWildlife(T,scene),meadow=addMeadow(T,scene);animateWorld=t=>{surface(t,distance);life(t,distance);meadow(t);};finish=createOilFinish(T,renderer,scene,camera);
      pickSubject=subjectModule.makeSubjectPicker(T,scene);samplePaint=subjectModule.samplePaint;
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
        if(!document.hidden)stepWalk(now);
        last=now;
        applyView();
        animateWorld(worldTime);finish.render();
        if(!ready&&vistaLoaded){ready=true;options.onReady?.();}
      }draw(0);
    }).catch(error=>{if(!ended)options.onError?.(error);});
    return api;
  }
  function build(T,scene,onVista){
    let finishedSurfaces=0;
    function surfaceReady(){if(++finishedSurfaces===2)onVista()}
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
    const waterClock={value:0},walkDistance={value:0};
    // The base panorama remains visible beyond the bounds of the shore painting,
    // notably when students tilt up and zoom into a cloud.
    const upperCloud={value:skyTexture},cloudPresent={value:0};
    new T.TextureLoader().load(cloudURL,texture=>{
      texture.colorSpace=T.SRGBColorSpace;texture.anisotropy=4;
      upperCloud.value=texture;cloudPresent.value=1;surfaceReady();
    },undefined,surfaceReady);
    dome.material.onBeforeCompile=shader=>{
      shader.uniforms.skyClock=waterClock;
      shader.uniforms.upperCloud=upperCloud;shader.uniforms.cloudPresent=cloudPresent;
      shader.vertexShader='varying float skyElevation; varying vec3 skyDirection;\n'+shader.vertexShader.replace('#include <project_vertex>',
        '#include <project_vertex>\nskyDirection=mat3(modelMatrix)*normalize(transformed);skyElevation=normalize(skyDirection).y;');
      shader.fragmentShader='varying float skyElevation; varying vec3 skyDirection; uniform float skyClock; uniform sampler2D upperCloud; uniform float cloudPresent;\n'+shader.fragmentShader.replace('#include <map_fragment>',`
        float skyMask=smoothstep(.13,.29,skyElevation);
        vec2 windUv=vMapUv;
        // A longitude shift moves cloud paint continuously around the panorama.
        windUv.x=fract(windUv.x+skyMask*skyClock*.00092);
        windUv.y+=skyMask*.0014*(sin(14.*windUv.x+.14*skyClock)-sin(14.*vMapUv.x));
        vec3 cloudRay=normalize(skyDirection);
        float elevation=asin(clamp(cloudRay.y,-1.,1.));
        float bearing=atan(cloudRay.x,-cloudRay.z)-${azimuth.toFixed(8)};
        float windAngle=skyClock*.00578053*smoothstep(.09,.22,cloudRay.y);
        float u=.51+(bearing-windAngle)/1.72;
        vec2 cloudUV=vec2(1.-abs(mod(u,2.)-1.),clamp((elevation+.045)/1.19,0.,1.));
        float blend=smoothstep(.07,.28,elevation)*cloudPresent;
        vec4 skyColour=mix(texture2D(map,windUv),texture2D(upperCloud,cloudUV),blend);
        float flank=smoothstep(.42,.78,abs(atan(sin(bearing),cos(bearing))));
        skyColour.rgb=mix(skyColour.rgb,mix(vec3(.46,.61,.72),vec3(.53,.67,.76),
          smoothstep(-.03,.12,elevation)),flank*(1.-smoothstep(.03,.16,elevation)));
        diffuseColor*=skyColour;`);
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
          row.push([Math.sin(a)*r,-.68+.59*crest*Math.pow(u,.82)+.63*relief*Math.sin(Math.PI*u),Math.cos(a)*r]);}
        rings.push(row);}
      for(let band=0;band<6;band++)strip(rings[band].map((p,i)=>[p,rings[band+1][i]]),mtn[layer],.17).userData.lakeSubject='mountain';
    }
    const farBank=paint(['#c9bcaf','#c7bbb4','#c9c3bd','#a9acae']);
    const paleBank=[];for(let i=0;i<=180;i++){const a=i*Math.PI/90,r=55+.42*Math.sin(a*9);
      paleBank.push([[Math.sin(a)*r,-.4,Math.cos(a)*r],[Math.sin(a)*(r+2),1.07+.16*Math.cos(a*12),Math.cos(a)*(r+2)]]);}
    strip(paleBank,farBank,.12).userData.lakeSubject='mountain';
    const road=paint(['#9ea4a8','#c2c4be','#acb0ae','#afb3b1']);
    const hillside=paint(['#88735f','#927e69','#aa9075','#846c5b']);
    new T.TextureLoader().load(rockURL,texture=>{
      texture.colorSpace=T.SRGBColorSpace;texture.wrapS=texture.wrapT=T.MirroredRepeatWrapping;texture.repeat.set(.48,.49);
      const tints=['#c7c8d2','#c9c4c4','#cac1b5','#c6b79d'];
      [...mtn,hillside].forEach((m,i)=>{m.map.dispose();m.map=texture;m.color.set(tints[i]);m.needsUpdate=true;});
    });
    function slope(x,z){const v=clamp((-z-30)/29,0,1);return -.56+v*v*(6.5+1.2*Math.sin(x*.17))+.25*v*Math.sin(x*.61+z*.57);}
    for(let iz=0;iz<22;iz++){let pairs=[];for(let j=0;j<=90;j++){const x=-65+j*1.45,z=-30-iz*1.22;
      pairs.push([[x,slope(x,z),z],[x,slope(x,z-1.22),z-1.22]]);}strip(pairs,hillside,.19).userData.lakeSubject='mountain';}
    let roadway=[];for(let i=0;i<=180;i++){
      const u=i/180,x=3+u*23+Math.sin(u*12)*6.8,z=-35-u*20;
      const dx=23+81.6*Math.cos(u*12),dz=-20,length=Math.hypot(dx,dz),w=.52-u*.32;
      const nx=-dz/length*w,nz=dx/length*w;
      roadway.push([[x-nx,slope(x-nx,z-nz)+.24,z-nz],[x+nx,slope(x+nx,z+nz)+.24,z+nz]]);
    }
    strip(roadway,road,.5).userData.lakeSubject='road';
    const water=paint(['#236b91','#3385a6','#65a9b4','#23759a','#8fbdb7','#4085a7'],24);
    // Connected strip of clear shallows. At a grazing angle from the starting
    // meadow the sky reflection conceals the bed; closer to shore it opens.
    const clearStrip=`float shallowStrip(vec2 p){
      vec2 d=p-vec2(.65,1.18);
      float along=dot(d,vec2(.902,-.433)),across=dot(d,vec2(.433,.902));
      float width=mix(1.42,2.14,smoothstep(.2,3.,along));
      float sides=1.-smoothstep(width,width+1.65,abs(across));
      return sides*smoothstep(-3.45,-1.20,along)*(1.-smoothstep(3.55,6.4,along));
    }`;
    water.transparent=true;water.depthWrite=false;
    water.onBeforeCompile=shader=>{
      shader.uniforms.waterClock=waterClock;shader.uniforms.walkDistance=walkDistance;
      shader.vertexShader='varying vec3 lakeWorld;\n'+shader.vertexShader.replace('#include <worldpos_vertex>','#include <worldpos_vertex>\nlakeWorld=(modelMatrix*vec4(transformed,1.)).xyz;');
      shader.fragmentShader=clearStrip+'\nvarying vec3 lakeWorld;uniform float waterClock;uniform float walkDistance;\n'+shader.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
        vec2 p=lakeWorld.xz;float shallow=shallowStrip(p)*smoothstep(1.3,4.45,walkDistance);
        float ripple=sin(p.y*13.+p.x*2.4+2.0*sin(p.x*3.7+p.y*3.1)+1.35*cos(p.x*2.47-p.y*1.43-waterClock*.31)+waterClock*.82);
        float crest=smoothstep(.92,.998,ripple)*(.04+.96*smoothstep(.05,.9,sin(p.x*5.4+p.y*1.3-waterClock*.65)));
        float small=smoothstep(.85,.995,sin(p.y*51.+p.x*8.5+sin(p.x*7.-waterClock*.2)));
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.20,.42,.49)+diffuseColor.rgb*.27,shallow*.85);
        diffuseColor.rgb+=vec3(.19,.22,.19)*(crest+.28*small)*shallow;
        diffuseColor.a=mix(1.,.14+.22*crest+.045*small,shallow);`);
    };
    const lake=mesh(new T.PlaneGeometry(240,240),water);lake.userData.lakeSubject='lake';lake.rotation.x=-Math.PI/2;lake.position.y=-.03;
    const floorMat=paint(['#53695b','#726f54','#769289','#af9d73']);
    const bottom=new T.TextureLoader().load(bedURL,tex=>{tex.colorSpace=T.SRGBColorSpace;tex.wrapS=tex.wrapT=T.MirroredRepeatWrapping;tex.repeat.set(3.2,4.9);floorMat.map.dispose();floorMat.map=tex;floorMat.color.set('#b6ccbe');floorMat.needsUpdate=true;});
    const floor=mesh(new T.PlaneGeometry(22,22),floorMat);floor.rotation.x=-Math.PI/2;floor.position.set(.65,-1.14,1.18);
    const shore=z=>{
      const zone=clamp((Math.abs(z-3.4)-2.8)/9,0,1);
      const blend=zone*zone*(3-2*zone);
      // Alternating coves and low grassy points along the side reaches.
      // The original bank is retained beneath the walk and the near wildlife.
      const points=2.65+1.65*Math.sin(z*.265+.32)+1.1*Math.cos(z*.137-.75)
        +.47*Math.sin(z*.67)+.21*Math.sin(z*1.36+.7)+.10*Math.cos(z*2.09);
      return bankAt(z)+blend*points;
    };
    const grassMat=paint(['#8c9a51','#96a05c','#728649','#acac67','#778e52','#bcc183']);
    const earthMat=paint(['#bcaa74','#aaa07a','#d4c093','#ab9e75']);
    const land=[],beach=[];for(let z=-135;z<=135;z+=.30){
      const edge=shore(z),side=clamp((Math.abs(z-3.4)-3)/8,0,1);
      const margin=.42+side*(.16+.11*Math.sin(z*.92));
      const lip=.18+side*(.035*Math.sin(z*.65)+.018*Math.cos(z*1.78));
      land.push([[-160,.25,z],[edge-margin,lip,z]]);
      beach.push([[edge-margin,lip,z],[edge+.25+side*.21*Math.cos(z*.46),-.43,z]]);
    }
    strip(land,grassMat,.52).userData.lakeSubject='meadow';strip(beach,earthMat,.55).userData.lakeSubject='meadow';
    // A painting registered to the original viewpoint supplies brushwork to the
    // visible terrain. Ray-to-image projection is independent of the live camera.
    const paintingCamera=new T.PerspectiveCamera(opening.fov,432/217,.08,200);
    paintingCamera.position.set(startX,groundAt(startX,startZ)+1.64,startZ);paintingCamera.rotation.set(opening.pitch,-azimuth,0,'YXZ');paintingCamera.updateMatrixWorld(true);
    const paintProjection=new T.Matrix4().multiplyMatrices(paintingCamera.projectionMatrix,paintingCamera.matrixWorldInverse);
    const targets=[...mtn.map(m=>[m,.999]),[farBank,.999],[road,.90],[hillside,.999],[grassMat,.87],[earthMat,.94],[water,.88],[dome.material,.999]];
    new T.TextureLoader().load(shoreURL,painting=>{
      // The moving eye can see the near bank outside the reference painting.
      // Use an oil-painted grass detail as the ground colour beneath the real stems.
      const grassTile=document.createElement('canvas');grassTile.width=grassTile.height=256;
      const img=painting.image,brush=grassTile.getContext('2d');
      brush.drawImage(img,img.width*.13,img.height*.66,img.width*.27,img.height*.12,0,0,256,256);
      const grassTexture=new T.CanvasTexture(grassTile);grassTexture.colorSpace=T.SRGBColorSpace;
      grassTexture.wrapS=grassTexture.wrapT=T.MirroredRepeatWrapping;grassTexture.repeat.set(2.55,2.75);
      grassMat.map.dispose();grassMat.map=grassTexture;
      painting.colorSpace=T.SRGBColorSpace;painting.anisotropy=4;
      for(const [material,strength] of targets){
        const original=material.onBeforeCompile.bind(material),isWater=material===water,isSky=material===dome.material;
        material.onBeforeCompile=(shader,renderer)=>{
          original(shader,renderer);
          shader.uniforms.terrainPlate={value:painting};shader.uniforms.paintProjection={value:paintProjection};
          if(isSky||isWater)shader.uniforms.surfaceTime=waterClock;
          shader.vertexShader='uniform mat4 paintProjection;varying vec4 platePosition;varying vec3 plateWorld;\n'+shader.vertexShader.replace('#include <project_vertex>','#include <project_vertex>\nplateWorld=(modelMatrix*vec4(transformed,1.)).xyz;platePosition=paintProjection*vec4(plateWorld,1.);');
          if(mtn.includes(material)||material===farBank||material===hillside||material===road){
            // Old front-facing supporting geometry has finite lateral edges.
            // Bring it below lake level gradually, before those edges can be seen.
            shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>',
              '#include <begin_vertex>\nvec2 bankRay=position.xz-vec2(-8.45,5.70);float bankTurn=atan(bankRay.x,-bankRay.y)-1.123276;float lower=smoothstep(.38,.735,abs(atan(sin(bankTurn),cos(bankTurn))));transformed.y=mix(transformed.y,-1.85,lower);');
          }
          const mixPaint=`
            vec2 puv=platePosition.xy/max(0.001,platePosition.w)*.5+.5;
            vec2 inset=min(puv,1.-puv);
            float inside=smoothstep(-.27,-.07,inset.x)*smoothstep(-.12,-.018,inset.y)*step(.001,platePosition.w);
            vec2 radial=plateWorld.xz-vec2(-8.45,5.70);
            float turn=atan(radial.x,-radial.y)-1.123276;
            turn=atan(sin(turn),cos(turn));
            ${mtn.includes(material)||material===hillside||material===farBank||material===road?'if(abs(turn)>.82)discard;':''}
            vec2 paintUv=puv;
            ${isSky?`
              vec3 ray=normalize(plateWorld-vec3(-8.45,1.83,5.70));
              float air=smoothstep(.09,.22,ray.y);
              // Backtrace a constant easterly angular drift. SphereGeometry's
              // increasing texture longitude is a positive rotation about Y.
              // A direction (w=0) projects without moving the reference camera.
              float angle=air*surfaceTime*(6.28318530718*.00092);
              float cs=cos(angle),sn=sin(angle);
              vec3 sourceRay=vec3(cs*ray.x+sn*ray.z,ray.y,cs*ray.z-sn*ray.x);
              vec4 sourceClip=paintProjection*vec4(sourceRay,0.);
              paintUv=.5+.5*sourceClip.xy/max(.001,sourceClip.w);
              vec2 skyInset=min(paintUv,1.-paintUv);
              inside=step(.001,sourceClip.w)*smoothstep(-.27,-.07,skyInset.x)*smoothstep(.012,.17+.035*sin(paintUv.x*11.3),skyInset.y);
              inside*=1.-smoothstep(.46,.72,abs(turn));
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
            paintUv.x=1.-abs(mod(paintUv.x,2.)-1.);
            vec3 pigment=texture2D(terrainPlate,clamp(paintUv,0.,1.)).rgb;
            ${isWater?`
              // Following the same near-to-far band of original lake pigment
              // preserves the colour gradient as the viewing angle changes.
              float offshore=length(radial),farWater=smoothstep(7.,51.,offshore);
              float lu=.48+.32*sin(turn*1.83+.24)+.065*sin(turn*6.15+offshore*.024);
              float lv=.456+.155*farWater+.006*sin(turn*3.1+offshore*.16)+flow*.0024;
              vec3 outerWater=texture2D(terrainPlate,vec2(lu,lv)).rgb;
              float flank=smoothstep(.38,.77,abs(turn));
              pigment=mix(pigment,outerWater,flank);
              inside=mix(inside,1.,flank);
            `:''}
            // Outside the painted foreground, retain the real tiled grass/soil.
            // Fade before the last pigment row can stretch across the ground.
            ${material===grassMat||material===earthMat?'inside*=smoothstep(.012,.11+.018*sin(8.9*paintUv.x),paintUv.y)*(1.-smoothstep(.38,.70,abs(turn)))*(1.-smoothstep(24.,45.,length(radial)));':''}
            float weight=inside*${strength.toFixed(2)};
            ${isWater?'weight*=1.-smoothstep(1.3,4.45,walkDistance)*shallowStrip(plateWorld.xz);':''}
            outgoingLight=mix(outgoingLight,pigment,weight);
            ${isWater?`
              // Scatter short warm/cool reflection strokes *after* the static
              // shoreline projection. The fish shallows keep their transparency.
              float packet=.5+.5*sin(wp.x*.61+wp.y*.21-surfaceTime*.39+
                                      1.6*sin(wp.x*.34+wp.y*.18));
              float shortCrest=smoothstep(.53,.99,.65*flow+.35*crossWave);
              float stroke=shortCrest*(.24+.76*smoothstep(.26,.87,packet));
              float depthMask=smoothstep(4.5,10.,length((wp-vec2(.65,1.18))*vec2(.85,1.)));
              float broad=(.55*flow+.45*crossWave)*.065;
              outgoingLight*=1.+distFade*depthMask*broad;
              outgoingLight+=vec3(.068,.10,.102)*stroke*distFade*depthMask;
            `:''}
          `;
          shader.fragmentShader=(isSky?'uniform mat4 paintProjection;\n':'')+(isSky||isWater?'uniform float surfaceTime;\n':'')+'uniform sampler2D terrainPlate;varying vec4 platePosition;varying vec3 plateWorld;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',mixPaint+'\n#include <opaque_fragment>');
        };
        const compilePaint=material.onBeforeCompile;
        material.onBeforeCompile=(shader,renderer)=>{compilePaint(shader,renderer);shader.fragmentShader=shader.fragmentShader.replace('#include <fog_fragment>','vec3 registeredPaint=gl_FragColor.rgb;\n#include <fog_fragment>\ngl_FragColor.rgb=mix(gl_FragColor.rgb,registeredPaint,weight);');};
        material.customProgramCacheKey=()=> 'qinghai-painted-'+(isWater?'water':isSky?'sky':'land')+'-'+strength;
        material.needsUpdate=true;
      }
      import(ridgeURL).then(({mountRidge})=>mountRidge(T,scene,paintingCamera)).then(surfaceReady,surfaceReady);
    },undefined,surfaceReady);
    const batches=new Map(),dummy=new T.Object3D();
    function dab(geom,mat,x,y,z,sx,sy,sz,rx=0,ry=0,rz=0){
      if(!batches.has(mat))batches.set(mat,new Map());const byMesh=batches.get(mat);
      if(!byMesh.has(geom))byMesh.set(geom,[]);
      dummy.position.set(x,y,z);dummy.rotation.set(rx,ry,rz);dummy.scale.set(sx,sy,sz);dummy.updateMatrix();byMesh.get(geom).push(dummy.matrix.clone());
    }
    const pebbleM=['#6c776d','#788475','#918878','#707b71','#918673'].map(matte);
    for(let i=0;i<82;i++){let x=between(-2,5),z=between(-2,4);if(x>shore(z)+.25){const size=between(.028,.073);dab(rugged,pick(pebbleM),x,-1.12,z,size*1.4,size*.62,size,between(0,.4),between(0,6),between(0,.3));}}
    for(const [mat,items] of batches){for(const [geo,matrices] of items){let inst=new T.InstancedMesh(geo,mat,matrices.length);matrices.forEach((m,i)=>inst.setMatrixAt(i,m));inst.computeBoundingSphere();scene.add(inst);}}
    return (t,walk)=>{waterClock.value=t;walkDistance.value=walk;};
  }
  let stillTools;
  async function stillSubjectAt(args){
    if(!stillTools)stillTools=(async()=>{
      const [T,{makeSubjectPicker},{makeStillAnimalPicker}]=await Promise.all([import(engine),import(subjectURL),import(animalPickerURL)]);
      const scene=new T.Scene(),camera=new T.PerspectiveCamera(46,1,.08,200);
      await new Promise(resolve=>build(T,scene,resolve));
      scene.updateMatrixWorld(true);
      const animals=await makeStillAnimalPicker();
      return {camera,pick:makeSubjectPicker(T,scene,(ray,padding,station,time)=>animals(ray,station,time,padding))};
    })();
    const {camera,pick}=await stillTools;
    const station=args.station??0,x=startX+station*forwardX,z=startZ+station*forwardZ;
    camera.position.set(x,groundAt(x,z)+1.64,z);
    camera.rotation.set(args.pitch??opening.pitch,-azimuth-(args.yaw||0),0,'YXZ');
    camera.aspect=args.aspect;camera.fov=args.fov??opening.fov;camera.updateProjectionMatrix();
    return pick(camera,args,station,args.time||0);
  }
  window.QinghaiScene={mount,opening,shots,limitOptics,stillSubjectAt};
})();


















