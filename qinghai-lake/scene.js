/* Qinghai Lake, an original fixed-viewpoint landscape. */
(() => {
  const engine = new URL('vendor/three.module.js', document.currentScript.src).href;
  const subjectURL=new URL('subject-picker.js?v=shore3',document.currentScript.src).href;
  const animalPickerURL=new URL('wildlife-picking.js?v=subject1',document.currentScript.src).href;
  const meadowURL=new URL("meadow.js?v=shore-field3",document.currentScript.src).href;
  const wildlifeURL=new URL("wildlife.js?v=shore-birds2",document.currentScript.src).href;
  const finishURL=new URL("oil-finish.js",document.currentScript.src).href;
  const shoreURL=new URL("meadow-vista.jpg",document.currentScript.src).href;
  const bedURL=new URL("lakebed-paint.jpg",document.currentScript.src).href;
  const ridgeURL=new URL("ridge-profile.js?v=solid-ridge1",document.currentScript.src).href;
  const skyURL=new URL("lake-sky.jpg",document.currentScript.src).href;
  const cloudURL=new URL("upper-cloud-oil.jpg",document.currentScript.src).href;
  const clamp = (v,a,b) => Math.min(b,Math.max(a,v));
  // The path follows one azimuth through the grass bank; optics are independent.
  const startX=-8.45,startZ=5.70,azimuth=Math.atan2(1,.48);
  const forwardX=Math.sin(azimuth),forwardZ=-Math.cos(azimuth);
  const pathMin=-2.60,pathMax=4.55,stride=.65;
  // Coordinates follow the walking route, with the other axis along the bank.
  const landAxis=(x,z)=>({f:(x-startX)*forwardX+(z-startZ)*forwardZ,a:(z-startZ)*forwardX-(x-startX)*forwardZ});
  const landPoint=(f,a,h)=>[startX+forwardX*f-forwardZ*a,h,startZ+forwardZ*f+forwardX*a];
  function shoreForward(a){
    const side=Math.max(0,Math.abs(a)-5.5);
    const bend=side*side/(side+7);
    const blend=Math.min(1,side/9);
    return 7.74+.054*Math.sin((2.35+forwardX*a)*.36)-.82*bend
      +blend*blend*(3-2*blend)*(.96*Math.sin(.35*a)+.48*Math.cos(.73*a)+.18*Math.sin(1.37*a));
  }
  function groundAt(x,z){
    const {f,a}=landAxis(x,z);
    return .18+.00135*(shoreForward(a)-.42-f);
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
      let vistaLoaded=false;const surface=build(T,scene,()=>{vistaLoaded=true;}),life=addWildlife(T,scene),meadow=addMeadow(T,scene,{shoreForward});animateWorld=t=>{surface(t,distance);life(t,distance);meadow(t);};finish=createOilFinish(T,renderer,scene,camera);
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
        float longitude=bearing-windAngle;
        float strip=longitude/1.63+.52;
        float x=fract(strip);
        // Non-repeating cloud features through the wrap: both samples move with the wind.
        float seam=1.-smoothstep(.012,.15,min(x,1.-x));
        float altitude=clamp((elevation+.18)/1.42,.017,.985);
        vec3 skyPaint=mix(texture2D(upperCloud,vec2(x,altitude)).rgb,
                         texture2D(upperCloud,vec2(fract(strip+.48),altitude*.96+.019)).rgb,seam);
        float mist=.61*(1.-smoothstep(-.045,.31,elevation));
        vec3 lowAir=mix(skyPaint,vec3(.45,.59,.73),mist);
        vec4 skyColour=mix(texture2D(map,windUv),vec4(lowAir,1.),cloudPresent);
        diffuseColor*=skyColour;`);
    };
    new T.TextureLoader().load(skyURL,tex=>{
      tex.colorSpace=T.SRGBColorSpace;dome.material.map=tex;dome.material.needsUpdate=true;skyTexture.dispose();
    });
    const water=paint(['#236b91','#3385a6','#65a9b4','#23759a','#8fbdb7','#4085a7'],24);
    // Optical depth follows the connected bank, including the coves on either side.
    const clearStrip=`float shoreDepth(vec2 p){
      vec2 d=p-vec2(-8.45,5.70);
      float f=dot(d,vec2(.901523,-.432731)),a=dot(d,vec2(.432731,.901523));
      float side=max(0.,abs(a)-5.5),bend=side*side/(side+7.);
      float edge=7.74+.054*sin((2.35+.901523*a)*.36)-.82*bend+
        smoothstep(0.,9.,side)*(.96*sin(.35*a)+.48*cos(.73*a)+.18*sin(1.37*a));
      return max(0.,f-edge);
    }
    float transmission(vec2 p){
      float depth=shoreDepth(p);
      float incidence=normalize(cameraPosition-vec3(p.x,-.03,p.y)).y;
      float slant=.36+.64*smoothstep(.047,.41,incidence);
      return .85*exp(-.105*depth)*slant;
    }`;
    water.transparent=true;water.depthWrite=false;
    water.onBeforeCompile=shader=>{
      shader.uniforms.waterClock=waterClock;shader.uniforms.walkDistance=walkDistance;
      shader.vertexShader='varying vec3 lakeWorld;\n'+shader.vertexShader.replace('#include <worldpos_vertex>','#include <worldpos_vertex>\nlakeWorld=(modelMatrix*vec4(transformed,1.)).xyz;');
      shader.fragmentShader=clearStrip+'\nvarying vec3 lakeWorld;uniform float waterClock;uniform float walkDistance;\n'+shader.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
        vec2 p=lakeWorld.xz;float shallow=transmission(p);
        float ripple=sin(p.y*13.+p.x*2.4+2.0*sin(p.x*3.7+p.y*3.1)+1.35*cos(p.x*2.47-p.y*1.43-waterClock*.31)+waterClock*.82);
        float crest=smoothstep(.92,.998,ripple)*(.04+.96*smoothstep(.05,.9,sin(p.x*5.4+p.y*1.3-waterClock*.65)));
        float small=smoothstep(.85,.995,sin(p.y*51.+p.x*8.5+sin(p.x*7.-waterClock*.2)));
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.20,.42,.49)+diffuseColor.rgb*.27,shallow*.85);
        diffuseColor.rgb+=vec3(.19,.22,.19)*(crest+.28*small)*shallow;
        diffuseColor.a=1.-shallow*(1.-.15*crest-.04*small);`);
    };
    const lake=mesh(new T.PlaneGeometry(240,240),water);lake.userData.lakeSubject='lake';lake.rotation.x=-Math.PI/2;lake.position.y=-.03;
    const floorMat=paint(['#6c8885','#829389','#92ada4','#b7b599']);
    const bottom=new T.TextureLoader().load(bedURL,tex=>{tex.colorSpace=T.SRGBColorSpace;tex.wrapS=tex.wrapT=T.MirroredRepeatWrapping;tex.repeat.set(35.,53.5);floorMat.map.dispose();floorMat.map=tex;floorMat.color.set('#99bfcd');floorMat.needsUpdate=true;});
    const floor=mesh(new T.PlaneGeometry(240,240),floorMat);floor.rotation.x=-Math.PI/2;floor.position.set(.65,-1.14,1.18);
    const grassMat=paint(['#8c9a51','#96a05c','#728649','#acac67','#778e52','#bcc183']);
    const earthMat=paint(['#bcaa74','#aaa07a','#d4c093','#ab9e75']);
    const land=[],beach=[];
    for(let i=-780;i<=780;i++){
      const a=i*.25,edge=shoreForward(a);
      const side=1-Math.exp(-Math.max(0,Math.abs(a)-4)*.12);
      const lip=.18+side*(.035*Math.sin(a*.65)+.018*Math.cos(a*1.78));
      const margin=.42+side*(.29+.14*Math.sin(a*.57));
      const top=landPoint(edge-margin,a,lip);
      land.push([landPoint(-205,a,lip+.00135*(edge-margin+205)),top]);
      beach.push([top,landPoint(edge+.38+side*.17*Math.cos(a*.46),a,-.43)]);
    }
    strip(land,grassMat,.52).userData.lakeSubject='meadow';strip(beach,earthMat,.55).userData.lakeSubject='meadow';
    // A painting registered to the original viewpoint supplies brushwork to the
    // visible terrain. Ray-to-image projection is independent of the live camera.
    const paintingCamera=new T.PerspectiveCamera(opening.fov,432/217,.08,200);
    paintingCamera.position.set(startX,groundAt(startX,startZ)+1.64,startZ);paintingCamera.rotation.set(opening.pitch,-azimuth,0,'YXZ');paintingCamera.updateMatrixWorld(true);
    const paintProjection=new T.Matrix4().multiplyMatrices(paintingCamera.projectionMatrix,paintingCamera.matrixWorldInverse);
    const targets=[[grassMat,.87],[earthMat,.94],[water,.88],[dome.material,.999]];
    new T.TextureLoader().load(shoreURL,painting=>{
      // The moving eye can see the near bank outside the reference painting.
      // Use an oil-painted grass detail as the ground colour beneath the real stems.
      const grassTile=document.createElement('canvas');grassTile.width=grassTile.height=256;
      const img=painting.image,brush=grassTile.getContext('2d');
      brush.drawImage(img,img.width*.13,img.height*.66,img.width*.27,img.height*.12,0,0,256,256);
      const grassTexture=new T.CanvasTexture(grassTile);grassTexture.colorSpace=T.SRGBColorSpace;
      grassTexture.wrapS=grassTexture.wrapT=T.MirroredRepeatWrapping;grassTexture.repeat.set(2.55,2.75);
      grassMat.map.dispose();grassMat.map=grassTexture;
      // Cropped entirely inside the painted blue-water band; mirrored mipmapped
      // wrapping gives the plane real detail through every viewing direction.
      const waterTile=document.createElement('canvas');waterTile.width=768;waterTile.height=128;
      waterTile.getContext('2d').drawImage(img,img.width*.12,img.height*.386,img.width*.75,img.height*.128,0,0,768,128);
      const waterPaint=new T.CanvasTexture(waterTile);waterPaint.colorSpace=T.SRGBColorSpace;
      waterPaint.wrapS=waterPaint.wrapT=T.MirroredRepeatWrapping;waterPaint.anisotropy=4;
      water.map.dispose();water.map=waterPaint;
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
            float inside=smoothstep(-.27,-.07,inset.x)*smoothstep(-.12,-.018,inset.y)*step(.001,platePosition.w);
            vec2 radial=plateWorld.xz-vec2(-8.45,5.70);
            float turn=atan(radial.x,-radial.y)-1.123276;
            turn=atan(sin(turn),cos(turn));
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
              float clearSky=smoothstep(.788,.827,paintUv.y);
              vec2 skyInset=min(paintUv,1.-paintUv);
              inside=step(.001,sourceClip.w)*smoothstep(-.27,-.07,skyInset.x)*smoothstep(.012,.17+.035*sin(paintUv.x*11.3),skyInset.y);
              inside*=clearSky*(1.-smoothstep(.46,.72,abs(turn)));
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
              // Two independent, orthogonal axes on the physical lake surface.
              // A second brush scale breaks up repetition without reflecting rays
              // from the camera or stretching a single row around a bearing.
              vec2 worldBrush=vec2(dot(wp,vec2(.433,.902)),dot(wp,vec2(.902,-.433)));
              vec2 wake=vec2(.004*crossWave,.008*flow)*distFade;
              vec2 uvA=worldBrush/vec2(15.1,3.9)+vec2(.26,.43)+wake;
              vec2 uvB=worldBrush/vec2(23.7,6.7)+vec2(.61,.18)-wake*.57;
              uvB.x+=.031*sin(worldBrush.y*.19);
              vec3 strokeA=texture2D(map,uvA).rgb;
              vec3 strokeB=texture2D(map,uvB).rgb;
              pigment=mix(strokeA,strokeB,.35);
              inside=1.;
            `:''}
            ${material===grassMat?`
              float f=dot(radial,vec2(.901523,-.432731)),a=dot(radial,vec2(.432731,.901523));
              float wing=smoothstep(3.5,8.,abs(a)),k=max(0.,abs(a)-5.5);
              float rim=7.74+.054*sin((2.35+.901523*a)*.36)-.82*k*k/(k+7.)
                +smoothstep(0.,9.,k)*(.96*sin(.35*a)+.48*cos(.73*a)+.18*sin(1.37*a));
              float flowerEnd=min(3.6+wing*(.48*sin(.43*a)+.26*sin(.83*a)),rim-2.10);
              float belt=(1.-smoothstep(flowerEnd-1.,flowerEnd+.12,f))*smoothstep(-10.,-4.8,f);
              vec2 groundUV=vec2(a*.13+f*.047,f*.19-a*.061);
              groundUV+=vec2(.068*sin(.31*f+.29*a),.065*cos(.41*a-.17*f));
              vec2 brushUV=1.-abs(mod(groundUV,2.)-1.);
              vec3 grassOil=texture2D(terrainPlate,vec2(.18+.225*brushUV.x,.23+.158*brushUV.y)).rgb;
              vec2 seedUV=1.-abs(mod(groundUV*1.81+vec2(.14,.33),2.)-1.);
              vec3 seedOil=texture2D(terrainPlate,vec2(.12+.144*seedUV.x,.036+.12*seedUV.y)).rgb;
              float seedCoverage=.47+.23*sin(a*.62+f*.51)+.19*cos(f*1.48-a*.35)+.085*sin(a*2.24+f*2.77);
              vec3 landOil=mix(grassOil,seedOil,belt*(.16+.38*smoothstep(.10,.86,seedCoverage)));
              float central=(1.-smoothstep(.27,.64,abs(turn)))*smoothstep(.012,.104,paintUv.y)
                *(1.-smoothstep(.421,.456,paintUv.y))*(1.-smoothstep(14.,30.,length(radial)));
              // A flower painted in the central source ends at the same
              // ground contour as the rooted plants and surrounding meadow.
              central*=mix(belt,1.,smoothstep(.178,.245,paintUv.y));
              pigment=mix(landOil,pigment,central);inside=1.;
            `:''}
            ${material===earthMat?'inside=0.;':''}
            float weight=inside*${strength.toFixed(2)};
            ${isWater?'weight=mix(weight,.83,transmission(plateWorld.xz));':''}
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
    for(let i=0;i<82;i++){let x=between(-2,5),z=between(-2,4);if(landAxis(x,z).f>shoreForward(landAxis(x,z).a)+.25){const size=between(.028,.073);dab(rugged,pick(pebbleM),x,-1.12,z,size*1.4,size*.62,size,between(0,.4),between(0,6),between(0,.3));}}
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


















