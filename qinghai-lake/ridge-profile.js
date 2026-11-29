export const crest=[0.24239,0.24352,0.24352,0.23901,0.23788,0.23112,0.22999,0.22773,0.23224,0.22773,0.22886,0.22773,0.22661,0.24014,0.21984,0.22322,0.22886,0.22097,0.22322,0.22322,0.22548,0.21984,0.21533,0.21871,0.21308,0.21871,0.21308,0.21082,0.21195,0.21421,0.21533,0.21984,0.21984,0.2221,0.22773,0.22773,0.22773,0.2345,0.22999,0.23337,0.22773,0.22886,0.22773,0.22548,0.23224,0.23112,0.23224,0.22773,0.22773,0.22999,0.22773,0.23112,0.23337,0.23337,0.23675,0.24126,0.24126,0.24126,0.24014,0.24239,0.23901,0.2345,0.23675,0.24126,0.24126,0.24352,0.24577,0.24577,0.24239,0.24239,0.2469,0.2469,0.2469,0.23901,0.24014,0.23901,0.2345,0.23563,0.23788,0.24014,0.24014,0.24239,0.24239,0.24577,0.24577,0.24915,0.24915,0.25592,0.25705,0.26043,0.26043,0.26043,0.26043,0.26043,0.26381,0.26719,0.26719,0.26945,0.26832,0.26832,0.2717,0.27057,0.27396,0.27057,0.27396,0.27508,0.28185,0.27508,0.27847,0.27621,0.27621,0.28185,0.27847,0.28185,0.27847,0.27621,0.28523,0.28185,0.28523,0.29087,0.29538,0.29312,0.28749,0.29538,0.28974,0.29087,0.29087,0.292,0.29763,0.29989,0.29876,0.30214,0.29763,0.29763,0.30101,0.29989,0.30327,0.30327,0.19166,0.30327,0.24577,0.30101,0.30101,0.18715,0.29989,0.18264,0.17926,0.18151,0.19053,0.27959,0.17926,0.18038,0.20519,0.30327,0.30327,0.30327,0.30327,0.20857,0.26043,0.21533,0.26719];// Register the hand-painted slopes to a terrace of real relief. The foot is
// nearer than the crest, so walking alters perspective and the ridge line.
export function mountRidge(T,scene,calibration){
  return new Promise(resolve=>new T.TextureLoader().load(new URL('ridge-oil.jpg',import.meta.url).href,texture=>{
    texture.colorSpace=T.SRGBColorSpace;texture.anisotropy=4;
    texture.wrapS=T.MirroredRepeatWrapping;
    const pos=[],uv=[],idx=[],cols=224,rows=19,tan=Math.tan(calibration.fov*Math.PI/360);
    function skyline(s){const n=Math.max(0,Math.min(160,s*160));
      if(n>132)return .300+.009*(n-132)/28+.0015*Math.sin(n*.17);
      const i=Math.trunc(n),j=Math.min(160,i+1),w=n-i;
      const val=k=>(crest[Math.max(0,k-1)]+crest[k]*2+crest[Math.min(160,k+1)])/4;
      return val(i)*(1-w)+val(j)*w;
    }
    for(let j=0;j<=rows;j++){const v=j/rows;
      for(let i=0;i<=cols;i++){
        const u=-.18+1.36*i/cols,wrap=1-Math.abs(((u%2)+2)%2-1),top=skyline(wrap);
        const foot=.316+.002*Math.sin(u*27)+.002*Math.cos(u*15);
        const sv=top+(foot-top)*v;
        const valley=Math.sin(30*u+v*3.2)+.45*Math.sin(79*u-4*v);
        const depth=48+(1-v)*9.5+Math.sin(Math.PI*v)*valley*2.0;
        const p=new T.Vector3((u*2-1)*tan*calibration.aspect,(1-sv*2)*tan,-1).multiplyScalar(depth);
        p.applyQuaternion(calibration.quaternion).add(calibration.position);
        pos.push(p.x,p.y,p.z);uv.push(2.55*u+.29+.065*Math.sin(u*9.1),1-v);
        if(i&&j){const d=j*(cols+1)+i,b=d-1,c=d-cols-1,a=c-1;idx.push(a,b,c,b,d,c);}
      }
    }
    const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geo.setIndex(idx);geo.computeVertexNormals();
    const material=new T.MeshBasicMaterial({map:texture,side:T.DoubleSide,fog:false,transparent:true,depthWrite:false});
    material.onBeforeCompile=shader=>{
      shader.vertexShader='varying float ridgeEndFade;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nridgeEndFade=1.-smoothstep(.78,1.44,abs(uv.x-1.55));');
      shader.fragmentShader='varying float ridgeEndFade;\n'+shader.fragmentShader;
      shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',
        '#include <map_fragment>\ndiffuseColor.a*=ridgeEndFade*smoothstep(0.,.12,vMapUv.y)*(1.-.45*smoothstep(.955,1.,vMapUv.y));');
    };
    const mountain=new T.Mesh(geo,material);mountain.userData.lakeSubject="mountain";mountain.renderOrder=-2;scene.add(mountain);
    // Continue the real ridgeline around the basin. Its skirt dips below the
    // lake; there is no vertical end face or separate rectangular sand shelf.
    const horizon=new T.Vector3(0,0,-1).applyQuaternion(calibration.quaternion);
    horizon.y=0;horizon.normalize();
    const right=new T.Vector3(-horizon.z,0,horizon.x);
    const p=[],st=[],faces=[],segments=420,bands=20;
    for(let k=0;k<=bands;k++){
      const v=k/bands;
      for(let i=0;i<=segments;i++){
        const a=(i/segments-.5)*Math.PI*2,s=Math.sin(a),c=Math.cos(a);
        const ridge=.062+.026*Math.sin(3*a+.7)+.024*Math.sin(6*a-1.3)+.012*Math.sin(14*a+.9)
          +.005*Math.sin(33*a+1.4)+.0028*Math.sin(62*a+.4);
        const apron=42+3.6*Math.sin(3*a+.22)+2.7*Math.sin(7*a-.8);
        const radius=apron+13*(1-v)+Math.sin(Math.PI*v)*(1.7*Math.sin(18*a+v*3)+.8*Math.sin(31*a-v*4));
        const height=(calibration.position.y+ridge*(apron+13))*(1-v)**.9-.33*v;
        p.push(calibration.position.x+radius*(horizon.x*c+right.x*s),height,
          calibration.position.z+radius*(horizon.z*c+right.z*s));
        st.push(i/segments,1-v);
        if(i&&k){const d=k*(segments+1)+i,b=d-1,c=d-segments-1,a=c-1;faces.push(a,b,c,b,d,c)}
      }
    }
    const hills=new T.BufferGeometry();hills.setAttribute('position',new T.Float32BufferAttribute(p,3));
    hills.setAttribute('uv',new T.Float32BufferAttribute(st,2));hills.setIndex(faces);hills.computeVertexNormals();
    const oil=new T.ShaderMaterial({
      uniforms:{canvasPaint:{value:texture}},side:T.DoubleSide,transparent:true,depthWrite:true,
      vertexShader:`varying vec2 hillUV;void main(){hillUV=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader:`uniform sampler2D canvasPaint;varying vec2 hillUV;
        void main(){
          float a=(hillUV.x-.5)*6.2831853;
          float alpha=smoothstep(.37,.62,abs(a));if(alpha<.001)discard;
          float u=hillUV.x*6.+.20*sin(a*4.+.3)+.09*sin(a*9.3);
          float v=hillUV.y,dry=smoothstep(.025,.21,v);
          float rv=clamp(.055+v*.82+.047*sin(7.*a+v*2.)+.025*sin(15.*a-v*3.),.03,.97);
          float j=fract(u),j2=fract(u+.49);
          vec3 raw=mix(texture2D(canvasPaint,vec2(j,rv)).rgb,texture2D(canvasPaint,vec2(j2,rv*.93+.025)).rgb,
                       1.-smoothstep(.035,.22,min(j,1.-j)));
          float lum=dot(raw,vec3(.26,.61,.13));
          vec3 warm=raw*vec3(.88,.90,.94);
          vec3 slope=mix(warm,vec3(.205,.27,.315),.19+.09*v);
          vec3 gravel=mix(slope*.85,vec3(.31,.30,.255)+vec3(lum*.15),.40+.09*sin(13.*a));
          gl_FragColor=vec4(mix(gravel,slope,dry),alpha);
          #include <colorspace_fragment>
        }`
    });
    const basin=new T.Mesh(hills,oil);basin.userData.lakeSubject="mountain";basin.renderOrder=-1;scene.add(basin);resolve();
  },undefined,()=>resolve()));
}

