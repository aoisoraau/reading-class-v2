import {addDistantShoal} from './shoal.js?v=shore-birds2';
/* Sculpted lake wildlife. Each animal's coloured surfaces share one indexed mesh
   per joint; animation moves the fin- and feather-bearing joints in 3D. */
export function addWildlife(T,scene,{geometryOnly=false}={}){
  const moveShoal=addDistantShoal(T,scene);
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
  const drakeFeather=painted(),larkFeather=painted(),paleFeather=painted(),moss=painted();
  function bindPigment(material,map){
    material.map=map;material.needsUpdate=true;
    for(const copy of variants.get(material)||[]){copy.map=map;copy.needsUpdate=true}
  }
  if(!geometryOnly)new T.TextureLoader().load(new URL('wildlife-paint.jpg',import.meta.url).href,texture=>{
    const img=texture.image;
    [gold,red,ivory,slate].forEach((m,i)=>{
      const c=document.createElement('canvas');c.width=c.height=512;
      c.getContext('2d').drawImage(img,(i%2)*img.width/2+4,Math.floor(i/2)*img.height/2+4,img.width/2-8,img.height/2-8,0,0,512,512);
      const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;map.wrapS=map.wrapT=T.MirroredRepeatWrapping;map.repeat.set(i<2?6.8:1.5,i<2?2.1:1);m.map=map;m.needsUpdate=true;for(const copy of variants.get(m)||[]){copy.map=map;copy.needsUpdate=true}
    });
    // Retain the real painted ridges, overlap and bristle direction. Re-pigment
    // the slate feathers for each species rather than tinting an entire animal.
    const charcoal=[26,25,31],silver=[119,119,132],umber=[85,59,39],ochre=[220,183,129];
    for(const [material,c0,c1] of [[drakeFeather,charcoal,silver],[larkFeather,umber,ochre],[paleFeather,[164,151,131],[255,249,224]]]){
      const tile=document.createElement('canvas');tile.width=tile.height=384;
      const pen=tile.getContext('2d');pen.drawImage(img,img.width*.505,img.height*.505,img.width*.484,img.height*.484,0,0,384,384);
      const px=pen.getImageData(0,0,384,384);
      for(let j=0;j<px.data.length;j+=4){
        const lum=.27*px.data[j]+.60*px.data[j+1]+.13*px.data[j+2];
        const level=Math.pow(Math.max(0,Math.min(1,(lum-11)/116)),.80);
        for(let ch=0;ch<3;ch++)px.data[j+ch]=c0[ch]+level*(c1[ch]-c0[ch]);
      }
      pen.putImageData(px,0,0);
      const map=new T.CanvasTexture(tile);map.colorSpace=T.SRGBColorSpace;
      map.wrapS=map.wrapT=T.MirroredRepeatWrapping;map.repeat.set(1.8,4);
      bindPigment(material,map);
    }
    texture.dispose();
  });
  if(!geometryOnly)new T.TextureLoader().load(new URL('meadow-vista.jpg',import.meta.url).href,source=>{
    const img=source.image,tile=document.createElement('canvas');tile.width=tile.height=256;
    const pen=tile.getContext('2d');pen.drawImage(img,img.width*.29,img.height*.63,img.width*.20,img.height*.085,0,0,256,256);
    const turfPaint=pen.getImageData(0,0,256,256);
    for(let j=0;j<turfPaint.data.length;j+=4){
      const value=.26*turfPaint.data[j]+.63*turfPaint.data[j+1]+.11*turfPaint.data[j+2];
      turfPaint.data[j]=63+value*.32;turfPaint.data[j+1]=76+value*.34;turfPaint.data[j+2]=41+value*.20;
    }
    pen.putImageData(turfPaint,0,0);
    const map=new T.CanvasTexture(tile);map.colorSpace=T.SRGBColorSpace;
    map.wrapS=map.wrapT=T.MirroredRepeatWrapping;map.repeat.set(2,4);
    bindPigment(moss,map);source.dispose();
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
  let shadowMap=null;
  if(!geometryOnly){
  const shadowCanvas=document.createElement('canvas');shadowCanvas.width=shadowCanvas.height=96;
  const pen=shadowCanvas.getContext('2d'),shade=pen.createRadialGradient(48,48,4,48,48,45);
  shade.addColorStop(0,'rgba(39,53,46,.52)');shade.addColorStop(.50,'rgba(47,66,54,.32)');shade.addColorStop(1,'rgba(58,72,67,0)');
  pen.fillStyle=shade;pen.fillRect(0,0,96,96);
  shadowMap=new T.CanvasTexture(shadowCanvas);shadowMap.colorSpace=T.SRGBColorSpace;
  }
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
  const swanPlacements=[[7.4,-2.0,.25,.93],[9.0,.35,.25,.89]];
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
    s.line(slate,[[.22,.044,0],[.44,.087,0],[.64,.095,0],[.82,.115,0]],.068,'#393b3b',.038);
    s.body(slate,[[.735,.114,0,.028,.034],[.82,.125,0,.055,.052],[.88,.122,0,.047,.041],[.94,.11,0,.021,.025]],'#393a3a');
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
        w.vane(u>.49?slate:ivory,[baseX,.02+u*.18,sign*z0],[tipX,.035+u*.24,sign*z1],[.76,0,sign*.38],.112-u*.019,.077,u>.49?'#505354':'#c3c8c7');
      }
      for(let j=0;j<9;j++){let u=j/8;
        w.vane(ivory,[.18-.22*u,.07+.17*u,sign*(.07+.82*u)],[-.15-.14*u,.11+.21*u,sign*(.22+.78*u)],[1,0,.12*sign],.086,.046,'#c6c9c5');}
      w.finish();wings.push(pivot);
    }
    g.position.set(x,y,z);g.rotation.y=yaw;g.scale.setScalar(scale);cranes.push({g,wings,x,y,z,i});
  });
  function identify(g,name){g.name=name;g.userData.species=name;g.userData.lakeSubject=({'天鵝':'swan','黑頸鶴':'crane','近岸魚':'fish','雲雀':'lark','鳳頭潛鴨':'duck'})[name]}
  for(const bird of swans)identify(bird.g,'天鵝');
  for(const bird of cranes)identify(bird.g,'黑頸鶴');
  for(const fish of fishes)identify(fish.g,'近岸魚');
  const duck=group(scene),duckHead=group(duck);
  identify(duck,'鳳頭潛鴨');
  const plumage=new Sculpture(duck);
  plumage.body(drakeFeather,[[-.27,.057,0,.009,.008],[-.22,.064,0,.047,.054],[-.14,.074,0,.070,.087],
    [-.025,.084,0,.092,.112],[.088,.082,0,.084,.104],[.153,.088,0,.060,.078],[.186,.104,0,.039,.043]],'#eae7ed');
  for(const side of [-1,1]){
    // The crescent flank lies below the drake's folded, nearly black wing.
    plumage.grid(paleFeather,12,6,(u,v)=>{
      const bow=Math.sin(Math.PI*u),x=-.195+.328*u;
      return [V(x,.068+bow*(v-.46)*.069,side*(.055+bow*(.054+.004*Math.sin(Math.PI*v)))),
        v>.78?'#e3dfcf':'#fffdf3'];
    });
    for(let j=0;j<4;j++)plumage.vane(drakeFeather,[.061-j*.018,.138,.065*side],[-.206-j*.009,.101,.060*side],[0,.35,side],.019,.010,'#e8e4ea');
  }
  plumage.finish();
  duckHead.position.set(.121,.105,0);
  const drake=new Sculpture(duckHead);
  drake.body(drakeFeather,[[-.046,.062,0,.031,.038],[-.012,.072,0,.066,.054],[.030,.077,0,.075,.065],
    [.068,.069,0,.062,.060],[.093,.052,0,.040,.046]],'#e2d9e9');
  drake.body(plain,[[.069,.053,0,.019,.037],[.111,.043,0,.017,.039],[.154,.036,0,.013,.035],[.172,.034,0,.006,.022]],'#72818a');
  drake.body(plain,[[.151,.036,0,.010,.031],[.172,.034,0,.007,.023],[.177,.032,0,.003,.012]],'#323438');
  for(const side of [-1,1]){
    drake.spot([.060,.083,.055*side],[.012,.013,.008],'#f2c53b');
    drake.spot([.062,.083,.062*side],[.005,.006,.003],'#211e1e');
  }
  for(let j=-2;j<=2;j++){
    drake.line(plain,[[.014,.141,j*.004],[-.021,.142,j*.006],[-.062,.129,j*.007],[-.096-.006*(2-Math.abs(j)),.085,j*.006]],.008,'#292832',.001);
  }
  drake.finish();
  // Three staggered swimming lanes. Reuse the painted geometry while each
  // duck keeps its own head and the wake on its actual path.
  const ducks=[[1.15,2.18,0,.80],[2.34,2.83,1.3,.77],[3.37,1.32,-.9,.82]].map(([x,z,phase,scale],i)=>{
    const body=i?duck.clone(true):duck;
    if(i)scene.add(body);
    body.scale.setScalar(scale);
    const head=body.children[0],duckWake=[];
  for(let j=0;j<3;j++){
    const ring=group(scene),stroke=new Sculpture(ring);
    const wash=new T.MeshBasicMaterial({color:'#a4c4c5',transparent:true,opacity:0,vertexColors:true,depthWrite:false,side:T.DoubleSide});
    for(const side of [-1,1])stroke.line(wash,[[-.07,0,.068*side],[-.18,0,.116*side],[-.31,0,.141*side]],.008,'#a2bcc0',.001);
    stroke.finish();ring.children.forEach(m=>m.renderOrder=2);duckWake.push({ring,wash});
  }
    return {body,head,x,z,phase,duckWake};
  });
  function duckPath(bird,t){
    const a=t*.42+.85+bird.phase;
    return [bird.x+.39*Math.sin(a),bird.z+.26*Math.cos(a),Math.atan2(.26*Math.sin(a),.39*Math.cos(a))];
  }
  const lark=group(scene),larkHead=group(lark);
  identify(lark,'雲雀');lark.scale.setScalar(.76);
  const feathers=new Sculpture(lark);
  feathers.body(larkFeather,[[-.074,.042,0,.016,.014],[-.046,.057,0,.033,.030],[-.003,.067,0,.048,.041],
    [.029,.076,0,.044,.040],[.055,.086,0,.033,.027],[.068,.093,0,.021,.019]],'#fff2d9');
  for(const side of [-1,1]){
    for(let k=0;k<5;k++){
      const z=side*(.027+k*.002);
      feathers.vane(larkFeather,[.018-k*.008,.090-k*.004,z],[-.073-k*.005,.050-k*.003,z],[0,.92,side*.35],.011,.002,k%2?'#f4e6ce':'#bfac95');
      feathers.line(plain,[[.043-k*.004,.091-k*.003,z],[.038-k*.004,.079-k*.003,z+.002*side]],.002,'#6a533a',.0007);
    }
    feathers.vane(plain,[-.045,.057,.009*side],[-.129,.033,.018*side],[0,0,side],.011,.003,'#736048');
    feathers.line(plain,[[-.004,.044,.014*side],[-.008,.017,.016*side],[.002,.004,.017*side]],.0030,'#9b7957',.0018);
    for(const toe of [-1,1])feathers.line(plain,[[.002,.004,.017*side],[.021,.002,.017*side+toe*.006]],.0018,'#947054',.001);
  }
  feathers.finish();larkHead.position.set(.039,.087,0);
  const face=new Sculpture(larkHead);
  face.body(larkFeather,[[-.024,.018,0,.021,.021],[-.008,.029,0,.034,.029],[.015,.027,0,.035,.029],[.039,.020,0,.020,.023]],'#f8ead7');
  for(const side of [-1,1]){
    face.line(plain,[[.002,.042,.023*side],[.015,.044,.026*side],[.032,.038,.021*side]],.0032,'#dcc5a0',.0014);
    face.spot([.019,.031,.027*side],[.006,.006,.003],'#2c241e');
  }
  for(let j=-1;j<=1;j++)face.vane(plain,[.003,.058,j*.004],[-.016,.077-Math.abs(j)*.005,j*.005],[1,0,0],.004,.001,'#776047');
  face.body(plain,[[.030,.020,0,.011,.011],[.051,.018,0,.008,.008],[.068,.016,0,.001,.001]],'#806747');
  face.finish();
  // A low hummock places the lark's feet on visible ground between grass blades.
  const perch=group(scene),turf=new Sculpture(perch);
  turf.body(moss,[[-.22,-.034,0,.005,.01],[-.14,-.012,0,.072,.13],[-.035,.030,0,.108,.15],
    [.046,.027,0,.105,.14],[.16,-.005,0,.072,.11],[.23,-.032,0,.005,.01]],'#c4ca9d');
  for(let j=0;j<26;j++){
    const a=j*2.4,x=.12*Math.cos(a)*(j%6)/6,z=.088*Math.sin(a)*(j%7)/7;
    const y=.132-.045*(Math.abs(x)/.12+Math.abs(z)/.088);
    turf.vane(plain,[x,y,z],[x+.016*Math.cos(a),y+.025+.012*(j%3),z+.012*Math.sin(a)],[1,0,.24],.0035,.008,j%2?'#657039':'#869654');
  }
  turf.finish();perch.position.set(-2.11,.205,2.68);perch.rotation.y=-.22;
  function moveLark(t){
    // A short ballistic hop alternates between two footholds. During the
    // longer intervals on the ground only the head turns.
    const cycle=t%8.2,second=cycle>4.1,u=Math.min(1,(cycle%4.1)/.29);
    const sign=second?-1:1,along=sign*(u-.5)*.096;
    const lift=.5*9.81*.29*.29*u*(1-u);
    lark.position.set(-2.11+along,.341-.009*Math.abs(2*u-1)+lift,2.68+.014*sign*(u-.5));
    lark.rotation.set(0,-1.03+.12*Math.sin(t*.85),.11*Math.sin(Math.PI*2*u));
    larkHead.rotation.y=.22*Math.sin(t*2.42)+.11*Math.sin(t*.72);
  }
  // Return position and tangent together so animals head into their turns.
  function swanPath(bird,t){
    const {x,z,i}=bird,phase=t*(.19+i*.017)+i*.70+1.36;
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
  function observerRange(objects,begin,end,aboveWater=false){
    const copies=new Map();
    for(const root of objects){
      root.visible=false;
      root.traverse(part=>{
        const src=part.material;if(!src||src.transparent)return;
        if(!copies.has(src)){
          const copy=src.clone();
          copy.alphaHash=!aboveWater;
          // Birds are drawn after the translucent lake. During the approach
          // use continuous coverage instead of stippling a small silhouette.
          // Once revealed they return to the ordinary opaque depth pass.
          if(aboveWater)copy.forceSinglePass=true;
          copies.set(src,copy);if(!variants.has(src))variants.set(src,[]);variants.get(src).push(copy);
        }
        part.material=copies.get(src);
        if(aboveWater)part.renderOrder=3;
      });
    }
    return distance=>{
      const u=Math.max(0,Math.min(1,(distance-begin)/(end-begin))),amount=u*u*(3-2*u);
      objects.forEach(root=>root.visible=amount>0);
      copies.forEach(copy=>{
        copy.opacity=amount;
        if(aboveWater){
          const blend=amount<1;
          if(copy.transparent!==blend){copy.transparent=blend;copy.needsUpdate=true}
        }
      });
      return amount;
    };
  }
  const revealFish=observerRange(fishes.flatMap(f=>[f.g,f.shadow]),2.65,4.13);
  const revealSwan=observerRange(swans.flatMap(s=>[s.g,...s.ripples.map(r=>r.ring)]),1.05,2.65,true);
  const revealCrane=observerRange(cranes.map(c=>c.g),1.85,3.40,true);
  const revealDuck=observerRange(ducks.flatMap(d=>[d.body,...d.duckWake.map(r=>r.ring)]),1.85,3.29,true);
  const revealLark=observerRange([lark],.79,2.3,true);
  let previous=null,elapsed=0;
  return (time,distance=0,poseTime)=>{
    const fishAmount=revealFish(distance),swanAmount=revealSwan(distance);revealCrane(distance);shadowMaterial.opacity=fishAmount;
    // A hidden tab can resume several minutes later. Preserve continuous motion.
    if(previous!==null)elapsed+=Math.max(0,Math.min(.20,time-previous));
    previous=time;
    const t=poseTime??elapsed;
    moveShoal(t,distance);
    const duckAmount=revealDuck(distance);revealLark(distance);
    for(const bird of ducks){
      const {body,head,phase,duckWake}=bird;
      const [x,z,heading]=duckPath(bird,t);
      body.position.set(x,-.024+.004*Math.sin(t*2.8+phase),z);
      body.rotation.set(0,heading,.012*Math.sin(t*2.1+phase),'YXZ');
      head.rotation.y=.13*Math.sin(t*.75+phase);head.rotation.z=.025*Math.sin(t*1.6+phase);
      duckWake.forEach(({ring,wash},j)=>{
        const age=(t/2.25+j/3+(phase+1)*.13)%1,[rx,rz,yaw]=duckPath(bird,t-2.25*age);
        ring.position.set(rx,-.016,rz);ring.rotation.y=yaw;
        ring.scale.set(body.scale.x*(1+.48*age),1,body.scale.x*(1+1.1*age));
        wash.opacity=duckAmount*.42*Math.sin(Math.PI*age);
      });
    }
    moveLark(t);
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



