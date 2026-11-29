// All botanical forms share a single indexed mesh. A second draw paints the dew.
export function addMeadow(T, scene, {shoreForward=()=>7.75}={}) {
  let seed = 62753;
  const rand = () => ((seed = (Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  const range = (a,b) => a+(b-a)*rand();
  const pick = values => values[Math.floor(rand()*values.length)];
  const tau = Math.PI*2;
  const shore=z=>-2.6+.48*z+.06*Math.sin(z*.36);
  function ground(x,z){
    const f=(x+8.45)*fx+(z-5.7)*fz,a=(z-5.7)*fx-(x+8.45)*fz;
    const side=1-Math.exp(-Math.max(0,Math.abs(a)-4)*.12);
    const lip=.18+side*(.035*Math.sin(a*.65)+.018*Math.cos(a*1.78));
    const margin=.42+side*(.29+.14*Math.sin(a*.57));
    return lip+.00135*(shoreForward(a)-margin-f);
  }
  const pos=[],rgb=[],indices=[],drops=[],windData=[],brushData=[];
  const windTime={value:0};
  let rootX=0,rootY=0,rootZ=0,flex=0;
  function root(x,y,z,stiffness){
    rootX=x;rootY=y;rootZ=z;flex=stiffness;
  }
  // Apply displacement after instancing, in the same lake coordinates for every plant.
  function breeze(material){
    material.onBeforeCompile=shader=>{
      shader.uniforms.windTime=windTime;
      shader.vertexShader='attribute vec3 plantWind;uniform float windTime;\n'+shader.vertexShader.replace('#include <project_vertex>',`
        vec4 mvPosition=vec4(transformed,1.);
        #ifdef USE_INSTANCING
          mvPosition=instanceMatrix*mvPosition;
        #endif
        float h=plantWind.y;
        #ifdef PAINTED_FLOWERS
          h*=uv.y;
        #endif
        float phase=plantWind.x;
        float gust=.46+.40*sin(windTime*1.48-phase)+.18*sin(windTime*2.73-phase*1.86);
        float bend=plantWind.z*gust*min(1.3,h/.53);
        mvPosition.xyz+=vec3(.93*sin(bend),cos(bend)-1.,.37*sin(bend))*h;
        mvPosition=modelViewMatrix*mvPosition;
        gl_Position=projectionMatrix*mvPosition;`);
    };
    return material;
  }
  const greens=['#526d37','#617a38','#798a42','#718744','#91a14c','#849549'];
  const leafColors=['#648050','#738c54','#587748'];
  const yellows=['#f7c438','#f4c528','#ffda48','#ffdf58'];
  function vertex(x,y,z,color,light=1,cross=0,along=0,kind=0) {
    brushData.push(cross,along,kind);
    const c=new T.Color(color);
    rgb.push(c.r*light,c.g*light,c.b*light);pos.push(x,y,z);windData.push(rootX*.85+rootZ*.34,Math.max(0,y-rootY),flex);
    return pos.length/3-1;
  }
  function ribbon(x,y,z,angle,h,w,reach,color,leaf=false,dew=false) {
    const dx=Math.cos(angle),dz=Math.sin(angle);
    let prev;
    for(let k=0;k<=4;k++){
      const t=k/4, b=reach*t*t;
      const xx=x+dx*b, yy=y+h*(t-.27*t*t), zz=z+dz*b;
      const width=w*(leaf ? .19+.84*Math.sin(Math.PI*t) : (1-t)*(.65+.55*Math.sin(Math.PI*t)));
      const s=k===4 ? .0005 : width;
      const l=vertex(xx-dz*s,yy,zz+dx*s,color,.76+.19*t,-1,t,1);
      vertex(xx+dx*s*.22,yy+s*.52,zz+dz*s*.22,color,1.12+.13*t,.22,t,1);
      vertex(xx+dz*s,yy,zz-dx*s,color,.85+.16*t,1,t,1);
      if(k) indices.push(prev,prev+1,l,prev+1,l+1,l,prev+1,prev+2,l+1,prev+2,l+2,l+1);
      if(k===2 && w>.019 && rand()<.25){
        const f=vertex(xx,yy+s*.53+.001,zz,'#b8bc6c',.99);
        vertex(xx+dz*s*.23,yy+s*.44+.003,zz-dx*s*.23,'#adbb70',1.0);
        vertex(xx+dx*reach*.095,yy+h*.067+s*.5,zz+dz*reach*.095,'#b0ba68',1.05);
        indices.push(f,f+1,f+2);
      }
      if(dew && k===3){
        const radius=range(.009,.014),leafY=yy+s*.52;
        drops.push([xx,leafY+radius*.65,zz,radius,rootX*.85+rootZ*.34,leafY-rootY,flex]);
      }
      prev=l;
    }
  }
  function stem(x,y,z,ex,ey,ez,r,color) {
    const a=pos.length/3;
    for(let j=0;j<2;j++)for(let i=0;i<3;i++){
      const ang=i*tau/3,rad=j?r*.63:r;
      vertex((j?ex:x)+rad*Math.cos(ang),j?ey:y,(j?ez:z)+rad*Math.sin(ang),color,.85+i*.08);
    }
    for(let i=0;i<3;i++){const k=(i+1)%3;indices.push(a+i,a+k,a+i+3,a+k,a+k+3,a+i+3);}
  }
  function bloom(x,y,z,size,bud=false) {
    const angle=range(0,tau);
    if(bud){
      const b=vertex(x,y,z,'#789139'),tip=vertex(x+.003,y+size*1.4,z,'#cad053');
      for(let i=0;i<4;i++)vertex(x+Math.cos(angle+i*tau/4)*size*.43,y+size*.65,z+Math.sin(angle+i*tau/4)*size*.43,'#9ba941');
      for(let i=0;i<4;i++){const q=b+2+i,k=b+2+(i+1)%4;indices.push(b,q,k,q,tip,k);}
      return;
    }
    const tilt=range(-.48,.48);
    for(let i=0;i<4;i++){
      const a=angle+i*tau/4,dx=Math.cos(a),dz=Math.sin(a),c=pick(yellows);
      const point=(r,w,l,color,v)=>vertex(x+size*(dx*r-dz*w),y+size*(l+tilt*dx*r),z+size*(dz*r+dx*w),color,v,w/.34,r,2);
      const start=pos.length/3,sections=6;
      for(let j=0;j<=sections;j++){
        const t=j/sections,rad=.012+1.01*t;
        const width=.335*Math.pow(Math.sin(Math.PI*Math.pow(t,1.18)),.62)+.004;
        for(let s=-1;s<=1;s++){
          const cup=.10*Math.abs(s)*Math.sin(t*Math.PI)-.04*(1-Math.abs(s));
          point(rad,s*width,-.08+.35*t+cup,c,.82+.20*t+.075*s);
        }
        if(j){const d=start+j*3;indices.push(d-3,d-2,d,d-2,d+1,d,d-2,d-1,d+1,d-1,d+2,d+1);}
      }
      const calyx=point(.06,0,-.15,'#8a922e',1);
      point(.45,.13,-.08,'#9a9a33',1);point(.62,0,.03,'#99a03c',1);indices.push(calyx,calyx+1,calyx+2);
    }
  }
  function mustard(x,y,z,h){
    root(x,y,z,.135);
    const ex=x+range(-.07,.07),ez=z+range(-.07,.07);
    stem(x,y,z,ex,y+h,ez,.009,'#758b3d');
    for(let i=0;i<3;i++){
      const t=.18+i*.16;
      ribbon(x+(ex-x)*t,y+h*t,z+(ez-z)*t,range(0,tau),h*range(.12,.22),h*.038,h*.18,pick(leafColors),true);
    }
    const turn=range(0,tau);
    for(let i=0;i<8;i++){
      const t=.58+i*.055,a=turn+2.4*i,r=h*(1.11-t)*range(.21,.38);
      const px=x+(ex-x)*t,pz=z+(ez-z)*t,bx=px+r*Math.cos(a),bz=pz+r*Math.sin(a),by=y+h*(t+.055);
      stem(px,y+h*t,pz,bx,by,bz,.0037,'#829440');
      bloom(bx,by,bz,i>5?h*.023:h*range(.048,.070),i>5);
    }
  }
  function tuft(x,z,scale,near){
    const y=ground(x,z);
    root(x,y,z,near ? .33 : .25);
    for(let i=0;i<(near?9:5);i++){
      const a=range(0,tau),r=range(0,.07)*scale;
      ribbon(x+r*Math.cos(a),y,z+r*Math.sin(a),a,range(.18,.56)*scale,range(.010,.026)*scale,range(.06,.28)*scale,pick(greens),false,near&&rand()<.045);
    }
    return y;
  }
  const bearing=Math.atan2(1,.48),fx=Math.sin(bearing),fz=-Math.cos(bearing);
  function location(forward,across){
    return {x:-8.45+fx*forward-fz*across,z:5.7+fz*forward+fx*across};
  }
  // Short green blades occupy the open middle meadow. Rapeseed follows a
  // parallel band closer to the walker, leaving the lake uninterrupted.
  for(let i=0;i<1750;i++){
    const forward=range(-3.7,7.4),across=range(-13,13),{x,z}=location(forward,across);
    if(forward>shoreForward(across)-.54||x>shore(z)-.5)continue;
    tuft(x,z,range(.24,.49),Math.abs(across)<3.5);
    if(forward<3.6+.15*Math.sin(across*.43)&&forward>-.75&&rand()<.44){
      mustard(x,ground(x,z),z,range(.21,.33));
    }
  }
  // A few mixed tufts soften the margin of the flower belt. Every flowering
  // stem shares a patch of living grass; the outward part stays mostly green.
  for(let i=0;i<52;i++){
    const forward=range(3.45,4.85),across=range(-12,12);
    if(forward>shoreForward(across)-1.6)continue;
    const {x,z}=location(forward,across);
    if(x>shore(z)-.72)continue;
    const y=tuft(x,z,range(.29,.43),true);
    if(i%3===0)mustard(x,y,z,range(.17,.25));
  }
  // Individual four-petal flowers also stand at the observer's feet along
  // the inland section of the path. Their stems share the local grass roots.
  for(let i=0;i<108;i++){
    const forward=range(-4.15,3.52),across=range(-3.25,3.25),{x,z}=location(forward,across);
    const y=tuft(x,z,range(.34,.58),true);
    mustard(x,y,z,range(.32,.52));
  }
  // Mixed side growth continues beyond the old rectangular hand-modelled plot.
  // Reserve a green strip before each cove, with an irregular inland flower margin.
  function flowerLimit(across){
    const k=Math.min(1,Math.max(0,(Math.abs(across)-3.5)/4.5)),s=k*k*(3-2*k);
    return Math.min(3.6+s*(.48*Math.sin(.43*across)+.26*Math.sin(.83*across)),shoreForward(across)-2.10);
  }
  for(let i=0;i<300;i++){
    const across=range(4,21)*(rand()<.5?-1:1),f=range(Math.min(-5.4,flowerLimit(across)-4),flowerLimit(across)+.48);
    const {x,z}=location(f,across),y=tuft(x,z,range(.29,.51),false);
    if(f<flowerLimit(across)&&rand()<.66)mustard(x,y,z,range(.26,.43));
  }
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute(pos,3));geometry.setAttribute('color',new T.Float32BufferAttribute(rgb,3));
  geometry.setAttribute('plantWind',new T.Float32BufferAttribute(windData,3));
  geometry.setAttribute('botanicalBrush',new T.Float32BufferAttribute(brushData,3));
  geometry.setIndex(indices);geometry.computeVertexNormals();
  const plantMaterial=breeze(new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}));
  const bendPlants=plantMaterial.onBeforeCompile;
  plantMaterial.onBeforeCompile=(shader,renderer)=>{
    bendPlants(shader,renderer);
    shader.vertexShader='attribute vec3 botanicalBrush;varying vec3 localBrush;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nlocalBrush=botanicalBrush;');
    shader.fragmentShader='varying vec3 localBrush;\n'+shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
      float side=localBrush.x,along=localBrush.y;
      float arc=side*(1.+.36*along)+.12*sin(5.*along+side);
      float grain=.5+.5*sin(20.*arc+2.*along+sin(10.*along+side));
      float bristle=(grain-.5)*(1.-smoothstep(.08,.34,fwidth(arc)));
      float vein=1.-smoothstep(.02,.16,abs(side-.08*sin(along*4.)));
      if(localBrush.z>.5 && localBrush.z<1.5){
        diffuseColor.rgb*=.95+.15*vein+.14*bristle;
        diffuseColor.rgb+=vec3(.005,.009,.001)*grain*along;
      }else if(localBrush.z>=1.5){
        diffuseColor.rgb*=vec3(.88+.20*along,.72+.32*along,.65+.41*along);
        diffuseColor.rgb+=vec3(.043,.033,.002)*(vein+.55*bristle);
        diffuseColor.rgb*=1.+.15*bristle;
      }`);
  };
  plantMaterial.customProgramCacheKey=()=> 'brush-along-leaves-and-petals';
  scene.add(new T.Mesh(geometry,plantMaterial));
  const dewGeometry=new T.SphereGeometry(1,7,5);
  dewGeometry.setAttribute('plantWind',new T.InstancedBufferAttribute(new Float32Array(drops.flatMap(d=>d.slice(4))),3));
  const dew=new T.InstancedMesh(dewGeometry,breeze(new T.MeshPhongMaterial({color:0xb8deda,specular:0xffffff,shininess:95})),drops.length);
  const o=new T.Object3D();
  drops.forEach(([x,y,z,r],i)=>{o.position.set(x,y,z);o.scale.set(r,r*.83,r);o.updateMatrix();dew.setMatrixAt(i,o.matrix);});
  dew.name='dew-on-meadow-blades';scene.add(dew);

  // Set the painted plants behind the nearest hand-modelled blades. Gently
  // bow the panels to give the two ends of a flower clump different depths.
  const flowers = new T.TextureLoader().load(new URL('rapeseed-clumps.webp',import.meta.url).href);
  flowers.colorSpace = T.SRGBColorSpace;
  const patchGeometry = new T.PlaneGeometry(1,1,4,3);
  const patchVertices = patchGeometry.attributes.position;
  for(let i=0;i<patchVertices.count;i++){
    const horizontal=patchVertices.getX(i);
    const t=patchGeometry.attributes.uv.getY(i);
    patchVertices.setZ(i,-.25*horizontal*horizontal+.048*Math.sin(3.4*horizontal)*t);
  }
  const painted=breeze(new T.MeshBasicMaterial({map:flowers,alphaTest:.055,transparent:true,depthWrite:true,side:T.DoubleSide,forceSinglePass:true}));
  const bendClumps=painted.onBeforeCompile;
  painted.onBeforeCompile=(shader,renderer)=>{
    bendClumps(shader,renderer);
    shader.vertexShader='attribute vec4 patchVariant;varying vec2 clumpUv;varying float turfClearance;\n'+shader.vertexShader
      .replace('#include <uv_vertex>',`#include <uv_vertex>
        clumpUv=uv;
        vec2 tileUv=vec2(patchVariant.z<0.?1.-uv.x:uv.x,uv.y);
        vMapUv=(patchVariant.xy+clamp(tileUv,.002,.998))*.5;`)
      .replace('vec4 mvPosition=vec4(transformed,1.);','vec4 mvPosition=vec4(transformed,1.);\nmvPosition.x+=.10*sin(plantWind.x*4.73)*uv.y*uv.y;')
      .replace('mvPosition=modelViewMatrix*mvPosition;','turfClearance=mvPosition.y-patchVariant.w;\nmvPosition=modelViewMatrix*mvPosition;');
    shader.fragmentShader='varying vec2 clumpUv;varying float turfClearance;\n'+shader.fragmentShader.replace('#include <alphatest_fragment>',`
      float base=.065+.026*sin(11.*clumpUv.x)+.014*sin(23.*clumpUv.x);
      float rootFade=smoothstep(base,base+.14,clumpUv.y)*smoothstep(.001,.021,turfClearance);
      float sideFade=smoothstep(.002,.036,min(clumpUv.x,1.-clumpUv.x));
      diffuseColor.a*=rootFade*sideFade;
      #include <alphatest_fragment>`);
  };
  painted.customProgramCacheKey=()=> 'four-rooted-oil-clumps';
  painted.defines={PAINTED_FLOWERS:1};
  const patches=[];
  for(let i=0;i<830;i++){
    const across=range(-17,17),forward=range(-1.75,3.60+.13*Math.sin(across*.58));
    if(forward>shoreForward(across)-1.65)continue;
    const {x,z}=location(forward,across),height=range(.19,.32);
    patches.push({x,z,height,width:height*range(1.12,1.72)});
  }
  // A foreground crop extends beyond the back stop. Its population thins
  // organically into the open meadow on the lake side. The flowers are
  // rooted painted clumps with height, gaps and parallax, not ground colour.
  for(let i=0;i<2500;i++){
    const forward=range(-4.65,3.85),across=range(-6.0,6.0);
    const drift=.56+.21*Math.sin(1.6*across+.67*forward)+.18*Math.cos(2.08*forward-.74*across);
    if(rand()>drift+.2)continue;
    const height=range(.30,.49)*(1-.15*Math.max(0,forward-2.65));
    const {x,z}=location(forward,across);
    patches.push({x,z,height,width:height*range(1.19,1.69),inland:true});
  }
  // Extend the same crop along both sides. Overlap the old dense centre
  // rather than ending it at a fixed lateral coordinate.
  for(let i=0;i<4400;i++){
    const across=range(3.4,32)*(rand()<.5?-1:1),a=Math.abs(across);
    const edge=flowerLimit(across),f=range(Math.min(-6.8,edge-4.8),edge+.54);
    const taper=Math.min(1,(a-3.4)/3.2)*Math.min(1,Math.max(0,(edge+.54-f)/1.25));
    const density=.72+.13*Math.sin(.61*across+.48*f)+.11*Math.sin(.92*f-.31*across);
    if(rand()>taper*density)continue;
    const {x,z}=location(f,across),height=range(.29,.49);
    patches.push({x,z,height,width:height*range(1.32,1.88),side:true});
  }
  const patchWind=patches.flatMap(p=>[p.x*.85+p.z*.34,p.height,.14]);
  patchGeometry.setAttribute('plantWind',new T.InstancedBufferAttribute(new Float32Array(patchWind),3));
  // Choose the least locally repeated silhouette. Random selection alone left
  // identical rounded flower heads side by side at the closest viewing angle.
  const tiles=[],cells=new Map();
  const tileData=patches.flatMap(({x,z},i)=>{
    const nearest=[9,9,9,9],cx=Math.floor(x/3),cz=Math.floor(z/3);
    for(let dz=-1;dz<=1;dz++)for(let dx=-1;dx<=1;dx++){
      const ids=cells.get((cx+dx)+','+(cz+dz));
      if(!ids)continue;
      for(const j of ids){
        const d2=(x-patches[j].x)**2+(z-patches[j].z)**2;
        nearest[tiles[j]]=Math.min(nearest[tiles[j]],d2);
      }
    }
    const tile=nearest.indexOf(Math.max(...nearest)),key=cx+','+cz;
    tiles.push(tile);
    if(!cells.has(key))cells.set(key,[]);
    cells.get(key).push(i);
    return [tile%2,Math.floor(tile/2),Math.sin(x*29+z*13)>0?-1:1,ground(x,z)];
  });
  patchGeometry.setAttribute('patchVariant',new T.InstancedBufferAttribute(new Float32Array(tileData),4));
  const flowerBed = new T.InstancedMesh(patchGeometry,painted,patches.length);
  patches.forEach(({x,z,height,width,inland},i)=>{
    const baseY=ground(x,z);
    o.position.set(x,baseY+height*.46,z);
    o.rotation.set(0,(inland?Math.atan2(-fx,-fz):Math.atan2(-8.45-x,5.70-z))+range(-.47,.47),range(-.049,.049));
    o.scale.set(width*.82,height,width*.82);o.updateMatrix();
    flowerBed.setMatrixAt(i,o.matrix);
    flowerBed.setColorAt(i,new T.Color().setRGB(range(.80,.98),range(.82,.98),range(.76,.92)));
  });
  flowerBed.name='rapeseed-in-grass';scene.add(flowerBed);
  return t=>{windTime.value=t;};
}










