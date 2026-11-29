export const crest=[0.24239,0.24352,0.24352,0.23901,0.23788,0.23112,0.22999,0.22773,0.23224,0.22773,0.22886,0.22773,0.22661,0.24014,0.21984,0.22322,0.22886,0.22097,0.22322,0.22322,0.22548,0.21984,0.21533,0.21871,0.21308,0.21871,0.21308,0.21082,0.21195,0.21421,0.21533,0.21984,0.21984,0.2221,0.22773,0.22773,0.22773,0.2345,0.22999,0.23337,0.22773,0.22886,0.22773,0.22548,0.23224,0.23112,0.23224,0.22773,0.22773,0.22999,0.22773,0.23112,0.23337,0.23337,0.23675,0.24126,0.24126,0.24126,0.24014,0.24239,0.23901,0.2345,0.23675,0.24126,0.24126,0.24352,0.24577,0.24577,0.24239,0.24239,0.2469,0.2469,0.2469,0.23901,0.24014,0.23901,0.2345,0.23563,0.23788,0.24014,0.24014,0.24239,0.24239,0.24577,0.24577,0.24915,0.24915,0.25592,0.25705,0.26043,0.26043,0.26043,0.26043,0.26043,0.26381,0.26719,0.26719,0.26945,0.26832,0.26832,0.2717,0.27057,0.27396,0.27057,0.27396,0.27508,0.28185,0.27508,0.27847,0.27621,0.27621,0.28185,0.27847,0.28185,0.27847,0.27621,0.28523,0.28185,0.28523,0.29087,0.29538,0.29312,0.28749,0.29538,0.28974,0.29087,0.29087,0.292,0.29763,0.29989,0.29876,0.30214,0.29763,0.29763,0.30101,0.29989,0.30327,0.30327,0.19166,0.30327,0.24577,0.30101,0.30101,0.18715,0.29989,0.18264,0.17926,0.18151,0.19053,0.27959,0.17926,0.18038,0.20519,0.30327,0.30327,0.30327,0.30327,0.20857,0.26043,0.21533,0.26719];
// The entire basin has one opaque, connected land surface. Its upper and
// lower edges are geometry. No sky or lake pixels are printed onto it.
export async function mountRidge(T,scene,camera){
  const texture=await new T.TextureLoader().loadAsync(new URL('ridge-oil.jpg',import.meta.url).href);
  texture.colorSpace=T.SRGBColorSpace;
  texture.wrapS=T.RepeatWrapping;
  texture.anisotropy=4;
  const origin=camera.position;
  const forward=new T.Vector3(0,0,-1).applyQuaternion(camera.quaternion);
  forward.y=0;forward.normalize();
  const right=new T.Vector3(-forward.z,0,forward.x);
  const tan=Math.tan(camera.fov*Math.PI/360);
  const limit=.57;
  function skyline(u){
    const n=Math.max(0,Math.min(160,u*160));
    if(n>132)return .300+.009*(n-132)/28+.0015*Math.sin(n*.17);
    const smooth=k=>(crest[Math.max(0,k-1)]+2*crest[k]+crest[Math.min(160,k+1)])/4;
    const i=Math.floor(n);return T.MathUtils.lerp(smooth(i),smooth(Math.min(160,i+1)),n-i);
  }
  function reference(a){
    // Invert the calibration camera's projected horizontal bearing for this
    // row, so the central painted silhouette retains its original angular size.
    let u=.5;
    for(let i=0;i<3;i++){
      const y=(1-2*skyline(u))*tan;
      const z=Math.cos(camera.rotation.x)-y*Math.sin(camera.rotation.x);
      u=.5+Math.tan(a)*z/(2*tan*camera.aspect);
    }
    const y=(1-2*skyline(u))*tan,p=camera.rotation.x;
    return (Math.sin(p)+y*Math.cos(p))*Math.cos(a)/(Math.cos(p)-y*Math.sin(p));
  }
  function topSlope(a){
    const edge=Math.sign(a)*limit;
    if(Math.abs(a)<=limit)return reference(a);
    const d=a-edge,span=Math.abs(d),base=reference(edge);
    const waves=x=>.027*Math.sin(4*x+.4)+.015*Math.sin(8*x-1)+.009*Math.sin(15*x+.8)
      +.0032*Math.sin(36*x-.5)+.0018*Math.sin(71*x);
    const weight=1-Math.exp(-span*2.2);
    return base+(waves(a)-waves(edge))*(1-Math.exp(-span*15))+(.063-base)*weight;
  }
  function point(a,v){
    const foot=82+5*Math.cos(2*a+.24)+3.1*Math.sin(5*a)+.9*Math.sin(13*a);
    const summit=foot+15+2.4*Math.sin(6*a);
    const radius=T.MathUtils.lerp(summit,foot,v)+Math.sin(Math.PI*v)*(1.4*Math.sin(15*a+v*2.7)+.63*Math.sin(29*a-v*3));
    const height=(origin.y+topSlope(a)*summit)*Math.pow(1-v,.93)-.48*v;
    return [origin.x+radius*(forward.x*Math.cos(a)+right.x*Math.sin(a)),height,
      origin.z+radius*(forward.z*Math.cos(a)+right.z*Math.sin(a))];
  }
  const pos=[],uv=[],idx=[],bands=24,segments=1152;
  for(let j=0;j<=bands;j++)for(let i=0;i<=segments;i++){
    const a=(i/segments-.5)*2*Math.PI,v=j/bands;
    pos.push(...point(a,v));uv.push(i/segments,1-v);
    if(i&&j){const d=j*(segments+1)+i,c=d-1,b=d-segments-1;idx.push(b-1,c,b,c,d,b)}
  }
  function geometry(position,texcoords,indices){
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(position,3));
    if(texcoords)g.setAttribute('uv',new T.Float32BufferAttribute(texcoords,2));
    g.setIndex(indices);return g;
  }
  const oil=new T.ShaderMaterial({
    uniforms:{pigment:{value:texture}},side:T.DoubleSide,
    vertexShader:'varying vec2 atlas;void main(){atlas=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:`uniform sampler2D pigment;varying vec2 atlas;
      void main(){
        float a=(atlas.x-.5)*6.2831853, v=atlas.y;
        float x=atlas.x*8.+.16*sin(a*4.+.3)+.052*sin(a*9.);
        float y=clamp(.043+.90*v+.030*sin(7.*a+2.*v)+.016*sin(17.*a-3.*v),.012,.978);
        float edge=min(fract(x),1.-fract(x));
        vec3 rock=mix(texture2D(pigment,vec2(x+.45,y*.94+.018)).rgb,
                      texture2D(pigment,vec2(x,y)).rgb,smoothstep(.012,.18,edge));
        float light=dot(rock,vec3(.26,.61,.13));
        vec3 foot=mix(rock,vec3(.41,.35,.27)*(.68+.85*light),.54);
        vec3 colour=mix(foot,rock,smoothstep(.065,.27,v+.031*sin(11.*a)+.016*sin(29.*a)));
        gl_FragColor=vec4(colour,1.);
        #include <colorspace_fragment>
      }`
  });
  const mountain=new T.Mesh(geometry(pos,uv,idx),oil);
  mountain.name='continuous-lakeside-mountain';mountain.userData.lakeSubject='mountain';scene.add(mountain);
  const path=[],triangles=[];
  for(let i=0;i<=145;i++){
    const u=i/145,a=-.31+.49*u;
    const v=.72+.09*Math.sin(u*8-.2)+.035*Math.sin(u*16);
    for(const dv of [-1,1]){const p=point(a,v+dv*(.0035+.004*Math.sin(Math.PI*u)));p[1]+=.028;path.push(...p);}
    if(i){const j=2*i;triangles.push(j-2,j-1,j,j-1,j+1,j);}
  }
  const road=new T.Mesh(geometry(path,null,triangles),new T.MeshBasicMaterial({color:0xab9b87,side:T.DoubleSide,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2}));
  road.userData.lakeSubject='road';scene.add(road);
}