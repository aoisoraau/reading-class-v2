// Small fish sharing shallows beyond the three foreground fish.
export function addDistantShoal(T,scene){
  const count=36,positions=[],colors=[],indices=[];
  function pt(x,y,z,shade){
    positions.push(x,y,z);colors.push(shade,shade,shade);return positions.length/3-1;
  }
  function tri(a,b,c){indices.push(a,b,c);}
  const ribs=[[-.094,.013,.013],[-.070,.019,.018],[-.036,.028,.026],[.010,.034,.030],[.047,.030,.025],[.077,.020,.018],[.089,.007,.008]];
  for(let k=0;k<ribs.length;k++){
    const [x,h,w]=ribs[k];
    for(let j=0;j<12;j++){const a=j*Math.PI/6;
      pt(x,h*Math.cos(a),w*Math.sin(a),.66+.31*(.5+.5*Math.cos(a))+.06*Math.sin(j*2+k));
    }
    if(k)for(let j=0;j<12;j++){const a=(k-1)*12+j,b=(k-1)*12+(j+1)%12;tri(a,b,a+12);tri(b,b+12,a+12);}
  }
  const nose=pt(.093,.001,0,.71);
  for(let j=0;j<12;j++)tri(6*12+j,6*12+(j+1)%12,nose);
  // Forked caudal fin, dorsal fin and paired pectoral fins.
  const root=pt(-.085,0,0,.76),v=pt(-.121,.001,0,.77);
  tri(root,pt(-.150,.039,0,.84),v);tri(root,v,pt(-.148,-.034,.001,.78));
  tri(pt(-.034,.024,0,.78),pt(-.037,.051,.002,.91),pt(.024,.027,0,.84));
  for(const sign of [-1,1])tri(pt(.036,.002,.021*sign,.92),pt(-.017,-.025,.048*sign,.70),pt(.006,-.007,.021*sign,.80));
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3));geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  geometry.setIndex(indices);geometry.computeVertexNormals();
  const clock={value:0},material=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide,transparent:true,opacity:0,depthWrite:false});
  material.onBeforeCompile=shader=>{
    shader.uniforms.shoalClock=clock;
    shader.vertexShader='uniform float shoalClock;attribute float fishPhase;varying vec3 paintedFish;\n'+shader.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
      paintedFish=position;float tailWeight=smoothstep(.035,.15,-position.x);
      transformed.z+=tailWeight*.033*sin(shoalClock*8.2+fishPhase+position.x*12.);`);
    shader.fragmentShader='varying vec3 paintedFish;\n'+shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
      float bristle=.5+.5*sin(184.*paintedFish.x+78.*paintedFish.y+sin(88.*paintedFish.z));
      float back=smoothstep(.002,.034,paintedFish.y);
      diffuseColor.rgb*=.76+.20*bristle+.10*(1.-back);
      float eye=1.-smoothstep(.004,.009,distance(paintedFish.xy,vec2(.071,.009)));
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.075,.080,.054),eye*.84);`);
  };
  const phases=new Float32Array(count),actors=[];
  const mesh=new T.InstancedMesh(geometry,material,count);
  mesh.name='distant-gold-red-shoal';mesh.userData.species='distant-fish';mesh.userData.lakeSubject='fish';mesh.userData.schoolSize=18;
  mesh.userData.separationPeriodSeconds=24;mesh.renderOrder=-1;mesh.frustumCulled=false;mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
  const palette=['#cf9944','#dbac51','#c19a54','#c77554','#c4684a','#d18e58'];
  // Adjacent paths that cross in plan occupy separate depths in the shoal.
  const depths=[0,2,3,2,0,1,0,2,0,1,3,2,1,0,0,2,0,2,1,2,3,2,3,0,1,0,1,0,1,2,1,0,2,3,0,2];
  const transform=new T.Object3D();
  for(let i=0;i<count;i++){
    const group=i<18?-1:1,n=i%18;
    const row=n<3?0:n<8?1:n<14?2:3,offset=[0,3,8,14][row],rowSize=[3,5,6,4][row],column=n-offset;
    const jitter=Math.sin(2.15*i);
    const across=(column-(rowSize-1)/2)*.193+(row%2)*.018+.025*jitter;
    const forward=(row-1.5)*.211+.075*Math.sin(column*1.10+row+group*.4);
    phases[i]=i*1.319;actors.push({group,across,forward,layer:depths[i],i,scale:.83+.20*(.5+.5*jitter)});
    mesh.setColorAt(i,new T.Color(palette[(i*7+Math.floor(i/4))%palette.length]));
  }
  geometry.setAttribute('fishPhase',new T.InstancedBufferAttribute(phases,1));scene.add(mesh);
  const a=.43273,b=.90152,w=2*Math.PI/24;
  function place(time,distance=0){
    const opacity=T.MathUtils.smoothstep(distance,1.90,4.20);
    mesh.visible=opacity>0;material.opacity=.97*opacity;clock.value=time;
    if(!mesh.visible)return;
    const cycle=w*time,offset=.59+.40*(1+Math.cos(cycle)),doffset=-.40*w*Math.sin(cycle);
    // The two schools drift on adjacent lanes as the separate leaders align.
    // Offsets stay non-crossing when the fish merge into one broad shoal.
    for(const actor of actors){
      const {group,across,forward,layer,i,scale}=actor;
      const pulse=.55*time,turn=.44*time+i*.27;
      const spread=1+.075*Math.sin(.56*time+group*.22);
      const u=group*offset+.25*Math.sin(pulse)+across*spread+.019*Math.sin(turn);
      const d=.40*Math.cos(pulse)+group*.14*Math.sin(cycle)+forward*spread+.022*Math.cos(turn);
      const du=group*doffset+.1375*Math.cos(pulse)+across*.042*Math.cos(.56*time+group*.22)+.00836*Math.cos(turn);
      const dd=-.22*Math.sin(pulse)+group*.14*w*Math.cos(cycle)+forward*.042*Math.cos(.56*time+group*.22)-.00968*Math.sin(turn);
      transform.position.set(3.47+a*u+b*d,-.45-layer*.116+.012*group+.013*Math.sin(time*.65+i),-.13+b*u-a*d);
      transform.rotation.set(.05*Math.cos(turn),Math.atan2(-(b*du-a*dd),a*du+b*dd)+.026*Math.sin(time*7+i),0,'YXZ');
      transform.scale.setScalar(scale);transform.updateMatrix();mesh.setMatrixAt(i,transform.matrix);
    }
    mesh.instanceMatrix.needsUpdate=true;
  }
  place(0,0);return place;
}



