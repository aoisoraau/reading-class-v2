/* Sculpted lake wildlife. Each animal's coloured surfaces share one indexed mesh
   per joint; animation moves the fin- and feather-bearing joints in 3D. */
export function addWildlife(T,scene){
  const ta=Math.PI*2;
  const V=(x,y,z)=>new T.Vector3(x,y,z);
  let seed=384304;
  const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  const range=(a,b)=>a+(b-a)*random();
  const group=p=>{const g=new T.Group();p.add(g);return g;};
  const mat=(tint='#ffffff')=>new T.MeshStandardMaterial({color:tint,roughness:1,vertexColors:true,side:T.DoubleSide});
  const painted=()=>new T.MeshBasicMaterial({color:'#ffffff',vertexColors:true,side:T.DoubleSide});
  const gold=painted(),red=painted(),ivory=painted(),slate=painted(),plain=mat();
  const variants=new Map();
  new T.TextureLoader().load(new URL('wildlife-paint.jpg',import.meta.url).href,texture=>{
    const img=texture.image;
    [gold,red,ivory,slate].forEach((m,i)=>{
      const c=document.createElement('canvas');c.width=c.height=512;
      c.getContext('2d').drawImage(img,(i%2)*img.width/2+4,Math.floor(i/2)*img.height/2+4,img.width/2-8,img.height/2-8,0,0,512,512);
      const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;map.wrapS=map.wrapT=T.MirroredRepeatWrapping;map.repeat.set(i<2?6.8:1.5,i<2?2.1:1);m.map=map;m.needsUpdate=true;for(const copy of variants.get(m)||[]){copy.map=map;copy.needsUpdate=true}
    });texture.dispose();
  });
  // The accumulator lets small details such as dark eyes, primaries and scale lines
  // share a draw call rather than issuing a separate draw for each painted mark.
  class Sculpture {
    constructor(parent){this.parent=parent;this.parts=new Map();}
    batch(material){if(!this.parts.has(material))this.parts.set(material,{pos:[],col:[],uv:[],idx:[]});return this.parts.get(material);}
    point(arr,p,color,u,v,shade=1){
      const col=new T.Color(color);arr.pos.push(p.x,p.y,p.z);arr.col.push(col.r*shade,col.g*shade,col.b*shade);arr.uv.push(u,v);return arr.pos.length/3-1;
    }
    grid(material,rows,cols,fn){
      const arr=this.batch(material),start=arr.pos.length/3;
      for(let i=0;i<=rows;i++)for(let j=0;j<=cols;j++){
        const p=fn(i/rows,j/cols);this.point(arr,p[0],p[1],p[2]??i/rows,p[3]??j/cols,p[4]??1);
        if(i&&j){const d=start+i*(cols+1)+j,b=d-1,c=d-cols-1,a=c-1;arr.idx.push(a,b,c,b,d,c);}
      }
    }
    body(material,ribs,color){
      this.grid(material,ribs.length-1,24,(u,v)=>{
        const a=v*ta,[x,y,z,ry,rz]=ribs[Math.round(u*(ribs.length-1))];
        return [V(x,y+Math.cos(a)*ry,z+Math.sin(a)*rz),color,u,v,.66+.32*(.5+.5*Math.cos(a))+.065*Math.sin(a)];
      });
    }
    line(material,coords,width,color,tip=width){
      const path=new T.CatmullRomCurve3(coords.map(a=>V(...a))),steps=Math.max(8,coords.length*3),frames=path.computeFrenetFrames(steps,false);
      this.grid(material,steps,8,(u,v)=>{const index=Math.round(u*steps),r=width+(tip-width)*u,a=v*ta;
        return [path.getPointAt(u).addScaledVector(frames.normals[index],Math.cos(a)*r).addScaledVector(frames.binormals[index],Math.sin(a)*r),color,u,v];});
    }
    spot(center,radii,color){
      this.grid(plain,7,10,(u,v)=>{const a=u*Math.PI,h=v*ta;return [V(center[0]+radii[0]*Math.sin(a)*Math.cos(h),center[1]+radii[1]*Math.cos(a),center[2]+radii[2]*Math.sin(a)*Math.sin(h)),color];});
    }
    vane(material,base,tip,side,width,camber,col){
      const b=V(...base),end=V(...tip),w=V(...side).normalize();
      this.grid(material,8,4,(u,v)=>{let h=Math.sin(u*Math.PI),s=(v*2-1);
        const p=b.clone().lerp(end,u).addScaledVector(w,s*width*Math.pow(h,.62)*(1.13-.27*u));p.y+=h*camber*(1-.76*Math.abs(s));
        return [p,col,u,v,.87+.13*(1-Math.abs(s))+.045*s];});
    }
    finish(){
      for(const [m,a] of this.parts){const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(a.pos,3));g.setAttribute('color',new T.Float32BufferAttribute(a.col,3));g.setAttribute('uv',new T.Float32BufferAttribute(a.uv,2));g.setIndex(a.idx);g.computeVertexNormals();const mesh=new T.Mesh(g,m);this.parent.add(mesh);}
    }
  }
  const shadowCanvas=document.createElement('canvas');shadowCanvas.width=shadowCanvas.height=96;
  const pen=shadowCanvas.getContext('2d'),shade=pen.createRadialGradient(48,48,4,48,48,45);
  shade.addColorStop(0,'rgba(39,53,46,.52)');shade.addColorStop(.50,'rgba(47,66,54,.32)');shade.addColorStop(1,'rgba(58,72,67,0)');
  pen.fillStyle=shade;pen.fillRect(0,0,96,96);
  const shadowMap=new T.CanvasTexture(shadowCanvas);shadowMap.colorSpace=T.SRGBColorSpace;
  const shadowMaterial=new T.MeshBasicMaterial({map:shadowMap,transparent:true,depthWrite:false});
  const shadowPlane=new T.PlaneGeometry(1,1);
  const fishes=[];
  // Fish face along local +X. Their peduncles precede a flexible, forked caudal fin.
  const fishPlacements=[[0,0,.2,.71],[0,0,.3,.58],[0,0,.4,.64]];
  fishPlacements.forEach(([x,z,yaw,scale],i)=>{
    let g=group(scene),body=new Sculpture(g),skin=gold;
    const fin=i%3===0?'#bc6652':'#c69a55',gill=i%3===0?'#995a48':'#9c794a';
    body.body(skin,[[-.39,.002,0,.023,.021],[-.32,.016,0,.035,.031],[-.23,.014,0,.067,.059],[-.09,.018,0,.105,.085],[.052,.021,0,.123,.092],[.178,.017,0,.112,.078],[.264,.009,0,.081,.061],[.315,-.002,0,.045,.043],[.344,-.008,0,.015,.018],[.35,-.007,0,.003,.003]],'#fff7dd');
    // Smaller scales cease at the bony operculum. This painted cap carries the eyes and mouth.
    body.body(plain,[[.166,.013,0,.110,.080],[.21,.012,0,.102,.074],[.262,.009,0,.084,.063],[.314,-.002,0,.048,.046],[.346,-.008,0,.018,.020],[.351,-.007,0,.003,.003]],i%3===0?'#bd7552':'#c4a35e');
    body.line(plain,[[.172,.120,0],[.215,.108,-.005],[.268,.089,-.005],[.312,.044,-.004]],.0049,i%3===0?'#db8960':'#ddbb72',.002);
    for(const sign of [-1,1]){
      body.spot([.237,.034,.062*sign],[.022,.023,.010],'#bfa873');body.spot([.239,.036,.073*sign],[.013,.015,.006],'#252a28');
      body.spot([.244,.042,.079*sign],[.004,.004,.002],'#ebe3c7');
      body.line(plain,[[.18,.086,.045*sign],[.151,.049,.074*sign],[.151,.002,.080*sign],[.174,-.056,.063*sign]],.0048,gill,.0023);
      body.vane(plain,[.132,-.018,.064*sign],[-.04,-.089,.15*sign],[.12,.98,.03],.028,.015,fin);
      body.vane(plain,[-.068,-.041,.069*sign],[-.16,-.095,.090*sign],[.3,.8,0],.024,.009,fin);
    }
    body.vane(plain,[.03,.102,0],[-.185,.125,0],[.15,.98,0],.044,.014,fin);
    body.line(plain,[[.344,-.012,-.012],[.325,-.017,0],[.344,-.012,.012]],.003,'#97684f');
    body.finish();
    let tail=group(g);tail.position.x=-.37;const fan=new Sculpture(tail);
    for(const k of [-1,1]){fan.vane(plain,[.018,.003,0],[-.183,.105*k,-.018],[.50,.85*k,0],.041,0,fin);
      for(let j=0;j<3;j++)fan.line(plain,[[.005,.005*k,0],[-.075,(.022+j*.011)*k,-.009],[-.154,(.071+j*.011)*k,-.015]],.0018,gill,.0008);}
    fan.finish();
    g.scale.setScalar(scale*.96);g.position.set(x,-.52-(i%4)*.051,z);g.rotation.y=yaw;
    const shadow=new T.Mesh(shadowPlane,shadowMaterial);scene.add(shadow);shadow.rotation.set(-Math.PI/2,0,yaw,'XYZ');shadow.scale.set(1.02*scale,.42*scale,1);shadow.renderOrder=-1;
    fishes.push({g,tail,shadow,x,z,yaw,i});
  });
  const swans=[];
  const swanPlacements=[[7.4,-2.0,.25,.93]];
  swanPlacements.forEach(([x,z,yaw,scale],i)=>{
    const g=group(scene),s=new Sculpture(g);
    s.body(ivory,[[-.78,.155,0,.012,.015],[-.57,.10,0,.115,.15],[-.32,.098,0,.186,.25],[-.03,.093,0,.227,.29],[.18,.115,0,.20,.26],[.38,.143,0,.14,.176],[.48,.15,0,.055,.057]],'#fffdf6');
    for(const sign of [-1,1]){
      for(let row=0;row<3;row++)for(let j=0;j<7;j++){
        const baseX=.26-j*.062-row*.02,baseY=.095+row*.069,baseZ=(.274-row*.033)*sign;
        s.vane(ivory,[baseX,baseY,baseZ], [baseX-.37-j*.016,baseY+.075+j*.014,baseZ+sign*.045],[.27,.56,.70*sign],.053+row*.01,.027,'#fffcf6');
      }
      for(let j=0;j<4;j++)s.vane(ivory,[-.26,.25,.15*sign],[-.77-j*.021,.20+j*.035,(.135-j*.028)*sign],[0,.76,.55*sign],.054,.052,'#e4e2de');
    }
    const neck=[[.28,.14,0],[.38,.27,0],[.36,.46,0],[.32,.67,0],[.37,.89,0],[.50,1.00,0],[.59,.98,0]];
    s.line(ivory,neck,.100,'#faf3df',.052);
    s.body(ivory,[[.49,.969,0,.045,.049],[.57,.984,0,.082,.075],[.65,.971,0,.069,.064],[.695,.952,0,.038,.048]],'#fbf3df');
    s.body(plain,[[.65,.954,0,.034,.055],[.69,.951,0,.032,.054],[.738,.931,0,.030,.044],[.803,.921,0,.018,.025],[.823,.921,0,.007,.008]],'#bc8a43');
    for(const sign of [-1,1]){s.spot([.644,.987,.061*sign],[.018,.016,.008],'#25272b');s.spot([.651,.992,.068*sign],[.004,.004,.002],'#e4e1ce');}
    s.finish();g.position.set(x,.023,z);g.scale.setScalar(scale);g.rotation.y=yaw;
    // Each wake crest stays where the swan passed, then opens and fades.
    const ripples=[];
    for(let j=0;j<5;j++){
      const ring=group(scene),model=new Sculpture(ring);
      const ink=new T.MeshBasicMaterial({color:'#c4dfea',vertexColors:true,transparent:true,opacity:0,depthWrite:false,side:T.DoubleSide});
      for(const side of [-1,1]){
        model.line(ink,[[-.24,0,.21*side],[-.35,.003,.29*side],[-.55,.006,.37*side],[-.81,0,.41*side]],.018,'#c6dce3',.003);
      }
      model.finish();ring.children.forEach(mesh=>mesh.renderOrder=2);ripples.push({ring,ink});
    }
    swans.push({g,ripples,x,z,i});
  });
  const cranes=[];
  [[10.0,3.8,-3.0,.54,.79]].forEach(([x,y,z,yaw,scale],i)=>{
    const g=group(scene),s=new Sculpture(g);
    s.body(ivory,[[-.58,.017,0,.018,.020],[-.37,.016,0,.079,.080],[-.13,.02,0,.132,.135],[.10,.018,0,.127,.14],[.31,.034,0,.083,.094],[.39,.047,0,.054,.055]],'#c2cbca');
    s.line(slate,[[.22,.044,0],[.44,.087,0],[.64,.095,0],[.82,.115,0]],.068,'#a9b6b9',.038);
    s.body(slate,[[.735,.114,0,.028,.034],[.82,.125,0,.055,.052],[.88,.122,0,.047,.041],[.94,.11,0,.021,.025]],'#b2bdc0');
    s.spot([.836,.164,0],[.041,.011,.029],'#9a4a42');
    s.body(plain,[[.90,.117,0,.025,.031],[1.04,.116,0,.016,.018],[1.16,.112,0,.002,.002]],'#777567');
    for(const sign of [-1,1]){
      s.line(plain,[[-.24,-.035,.06*sign],[-.48,-.067,.055*sign],[-.74,-.089,.04*sign],[-.92,-.099,.062*sign]],.013,'#414746',.005);
      s.vane(slate,[-.20,.018,.042*sign],[-.66,.003,.088*sign],[0,1,0],.040,.013,'#9ca9b1');
    }
    s.finish();const wings=[];
    for(const sign of [-1,1]){const pivot=group(g),w=new Sculpture(pivot);
      for(let j=0;j<12;j++){
        const u=j/11,z0=.06+.82*u,z1=.32+1.0*u,baseX=.13-.19*u,tipX=-.37-.44*u*u;
        w.vane(u>.49?slate:ivory,[baseX,.02+u*.18,sign*z0],[tipX,.035+u*.24,sign*z1],[.76,0,sign*.38],.112-u*.019,.077,u>.49?'#a4b0b3':'#c3c8c7');
      }
      for(let j=0;j<9;j++){let u=j/8;
        w.vane(ivory,[.18-.22*u,.07+.17*u,sign*(.07+.82*u)],[-.15-.14*u,.11+.21*u,sign*(.22+.78*u)],[1,0,.12*sign],.086,.046,'#c6c9c5');}
      w.finish();wings.push(pivot);
    }
    g.position.set(x,y,z);g.rotation.y=yaw;g.scale.setScalar(scale);cranes.push({g,wings,x,y,z,i});
  });
  // Return position and tangent together so animals head into their turns.
  function swanPath(bird,t){
    const {x,z,i}=bird,phase=t*(.19+i*.017)+i*2.26+.25;
    const rx=1.22,rz=.65;
    return [x+rx*Math.sin(phase),z+rz*Math.cos(phase),Math.atan2(rz*Math.sin(phase),rx*Math.cos(phase))];
  }
  function shoalPoint(i,t){
    // Stagger the fish along one oval at three depths without converging.
    const angle=.40*t+2.0944*i+.07*Math.sin(.63*t+i);
    return [.65+.69*Math.sin(angle),1.18+.43*Math.cos(angle)+.10*(i-1)];
  }
  function cranePath(i,t){
    const p=.32*t-.78,rx=3.7,rz=2.9;
    const dx=.32*rx*Math.cos(p),dz=-.32*rz*Math.sin(p),speed=Math.hypot(dx,dz);
    const vy=.12*.32*Math.cos(p)+.018*2.65*Math.cos(2.65*t);
    return {x:10+rx*Math.sin(p),z:-3+rz*Math.cos(p),y:3.8+.12*Math.sin(p)+.018*Math.sin(2.65*t),
      yaw:Math.atan2(-dz,dx),pitch:Math.atan2(vy,speed),bank:-Math.atan(.32**3*rx*rz/(speed*9.81))};
  }
  // Use Three's object-space alpha hash on solid parts: animals under water
  // keep their normal depth sorting throughout the gradual visibility change.
  function observerRange(objects,begin,end){
    const copies=new Map();
    for(const root of objects){
      root.visible=false;
      root.traverse(part=>{
        const src=part.material;if(!src||src.transparent)return;
        if(!copies.has(src)){
          const copy=src.clone();copy.alphaHash=true;
          copies.set(src,copy);if(!variants.has(src))variants.set(src,[]);variants.get(src).push(copy);
        }
        part.material=copies.get(src);
      });
    }
    return distance=>{
      const u=Math.max(0,Math.min(1,(distance-begin)/(end-begin))),amount=u*u*(3-2*u);
      objects.forEach(root=>root.visible=amount>0);
      copies.forEach(copy=>copy.opacity=amount);
      return amount;
    };
  }
  const revealFish=observerRange(fishes.flatMap(f=>[f.g,f.shadow]),2.65,4.13);
  const revealSwan=observerRange(swans.flatMap(s=>[s.g,...s.ripples.map(r=>r.ring)]),1.05,2.65);
  const revealCrane=observerRange(cranes.map(c=>c.g),1.85,3.40);
  let previous=null,elapsed=0;
  return (time,distance=0)=>{
    const fishAmount=revealFish(distance),swanAmount=revealSwan(distance);revealCrane(distance);shadowMaterial.opacity=fishAmount;
    // A hidden tab can resume several minutes later. Preserve continuous motion.
    if(previous!==null)elapsed+=Math.max(0,Math.min(.20,time-previous));
    previous=time;
    const t=elapsed;
    fishes.forEach(({g,tail,shadow,i})=>{
      const [x,z]=shoalPoint(i,t),[nx,nz]=shoalPoint(i,t+.055);
      const yaw=Math.atan2(z-nz,nx-x);
      const beat=t*(7.7+i*.19)+i*1.8;
      g.position.set(x,-.29-i*.045+.024*Math.sin(t*.81+i),z);
      g.rotation.y=yaw+.040*Math.sin(beat);
      g.rotation.z=.045*Math.sin(t*1.03+i*.85);
      g.rotation.x=.065*Math.sin(t*.74+i);
      tail.rotation.y=.56*Math.sin(beat-.78);
      shadow.rotation.z=yaw;shadow.position.set(x+.075,-1.126,z-.07);
    });
    swans.forEach(bird=>{
      const {g,ripples,i}=bird,[x,z,heading]=swanPath(bird,t);
      g.position.set(x,.022+.012*Math.sin(t*1.46+i),z);
      g.rotation.y=heading;g.rotation.z=.022*Math.sin(t*1.22+i*.70);
      ripples.forEach(({ring,ink},j)=>{
        const lifetime=3.1,age=(t/lifetime+j/ripples.length+i*.27)%1;
        const [rx,rz,priorHeading]=swanPath(bird,t-age*lifetime);
        ring.position.set(rx,-.013,rz);ring.rotation.y=priorHeading;
        ring.scale.set(.76+.57*age,1,.85+1.78*age);
        ink.opacity=swanAmount*.80*Math.sin(Math.PI*age)**.64;
      });
    });
    cranes.forEach(({g,wings,i})=>{
      const p=cranePath(i,t);
      g.position.set(p.x,p.y,p.z);g.rotation.set(p.bank,p.yaw,p.pitch,'YXZ');
      const beat=t*(4.6+.10*i)+i*1.63;
      const glide=Math.max(0,Math.min(1,1.8*(.5+.5*Math.sin(t*.82+i*1.44))-.26));
      const flapping=glide*glide*(3-2*glide);
      const angle=-.16+flapping*(.82*Math.sin(beat)+.09*Math.sin(2*beat));
      wings[0].rotation.x=angle;wings[1].rotation.x=-angle;
    });
  };
}



