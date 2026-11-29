// All botanical forms share a single indexed mesh. A second draw paints the dew.
export function addMeadow(T, scene) {
  let seed = 62753;
  const rand = () => ((seed = (Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  const range = (a,b) => a+(b-a)*rand();
  const pick = values => values[Math.floor(rand()*values.length)];
  const tau = Math.PI*2;
  const shore=z=>-2.6+.48*z+.06*Math.sin(z*.36);
  const pos=[],rgb=[],indices=[],drops=[],windData=[];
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
  function vertex(x,y,z,color,light=1) {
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
      const l=vertex(xx-dz*s,yy,zz+dx*s,color,.76+.19*t);
      vertex(xx+dx*s*.22,yy+s*.52,zz+dz*s*.22,color,1.12+.13*t);
      vertex(xx+dz*s,yy,zz-dx*s,color,.85+.16*t);
      if(k) indices.push(prev,prev+1,l,prev+1,l+1,l,prev+1,prev+2,l+1,prev+2,l+2,l+1);
      if(k===2 && w>.019 && rand()<.25){
        const f=vertex(xx,yy+s*.53+.001,zz,'#b8bc6c',.99);
        vertex(xx+dz*s*.23,yy+s*.44+.003,zz-dx*s*.23,'#adbb70',1.0);
        vertex(xx+dx*reach*.095,yy+h*.067+s*.5,zz+dz*reach*.095,'#b0ba68',1.05);
        indices.push(f,f+1,f+2);
      }
      if(dew && k===3) drops.push([xx,yy+s*.52+.009,zz,range(.010,.017),rootX*.85+rootZ*.34,yy+s*.52-rootY,flex]);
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
      const point=(r,w,l,color,v)=>vertex(x+size*(dx*r-dz*w),y+size*(l+tilt*dx*r),z+size*(dz*r+dx*w),color,v);
      const p=point(0,0,-.10,'#b39120',1);
      point(.53,-.32,.12,c,.91);point(.95,-.29,.26,c,1.04);
      point(1.03,.12,.30,c,1.12);point(.65,.36,.19,c,1.05);point(.55,.015,.06,c,.95);
      indices.push(p,p+1,p+5,p+1,p+2,p+5,p+2,p+3,p+5,p+3,p+4,p+5,p+4,p,p+5);
      const s=point(.06,0,-.15,'#8a922e',1);
      point(.45,.13,-.08,'#9a9a33',1);point(.62,0,.03,'#99a03c',1);indices.push(s,s+1,s+2);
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
    const y=.182+.07*(shore(z)-.42-x)/(shore(z)-.42+47);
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
    if(x>shore(z)-.5)continue;
    tuft(x,z,range(.24,.49),Math.abs(across)<3.5);
    if(forward<3.6+.15*Math.sin(across*.43)&&forward>-.75&&rand()<.44){
      mustard(x,.182+.07*(shore(z)-.42-x)/(shore(z)-.42+47),z,range(.21,.33));
    }
  }
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute(pos,3));geometry.setAttribute('color',new T.Float32BufferAttribute(rgb,3));
  geometry.setAttribute('plantWind',new T.Float32BufferAttribute(windData,3));
  geometry.setIndex(indices);geometry.computeVertexNormals();
  scene.add(new T.Mesh(geometry,breeze(new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}))));
  const dewGeometry=new T.SphereGeometry(1,7,5);
  dewGeometry.setAttribute('plantWind',new T.InstancedBufferAttribute(new Float32Array(drops.flatMap(d=>d.slice(4))),3));
  const dew=new T.InstancedMesh(dewGeometry,breeze(new T.MeshPhongMaterial({color:0xb8deda,specular:0xffffff,shininess:95})),drops.length);
  const o=new T.Object3D();
  drops.forEach(([x,y,z,r],i)=>{o.position.set(x,y,z);o.scale.set(r,r*.83,r);o.updateMatrix();dew.setMatrixAt(i,o.matrix);});
  scene.add(dew);

  // Set the painted plants behind the nearest hand-modelled blades. Gently
  // bow the panels to give the two ends of a flower clump different depths.
  const flowers = new T.TextureLoader().load(new URL('meadow-paint.png',import.meta.url).href);
  flowers.colorSpace = T.SRGBColorSpace;
  const patchGeometry = new T.PlaneGeometry(1,1,6,4);
  const patchVertices = patchGeometry.attributes.position;
  for(let i=0;i<patchVertices.count;i++){
    const horizontal=patchVertices.getX(i);
    patchVertices.setZ(i,-.32*horizontal*horizontal);
  }
  const painted=breeze(new T.MeshBasicMaterial({map:flowers,alphaTest:.3,side:T.DoubleSide}));
  painted.defines={PAINTED_FLOWERS:1};
  const patches=[];
  for(let i=0;i<830;i++){
    const across=range(-17,17),forward=range(-1.75,3.60+.13*Math.sin(across*.58));
    const {x,z}=location(forward,across),height=range(.19,.32);
    patches.push({x,z,height,width:height*range(1.12,1.72)});
  }
  const patchWind=patches.flatMap(p=>[p.x*.85+p.z*.34,p.height,.14]);
  patchGeometry.setAttribute('plantWind',new T.InstancedBufferAttribute(new Float32Array(patchWind),3));
  const flowerBed = new T.InstancedMesh(patchGeometry,painted,patches.length);
  patches.forEach(({x,z,height,width},i)=>{
    const ground=.182+.07*(shore(z)-.42-x)/(shore(z)-.42+47);
    o.position.set(x,ground+height*.47,z);
    o.rotation.set(0,Math.atan2(-8.45-x,5.70-z)+range(-.29,.29),range(-.075,.075));
    o.scale.set(width,height,width);o.updateMatrix();
    flowerBed.setMatrixAt(i,o.matrix);
    flowerBed.setColorAt(i,new T.Color().setRGB(range(.80,.98),range(.82,.98),range(.76,.92)));
  });
  scene.add(flowerBed);
  return t=>{windTime.value=t;};
}





