// The first pass keeps the scene's full-resolution silhouettes. The finishing pass
// lays down narrow bristle marks in CSS-pixel units, independent of iPad density.
export function createOilFinish(THREE, renderer, scene, camera) {
  const target = new THREE.WebGLRenderTarget(1, 1, {
    depthBuffer: true,
    stencilBuffer: false,
    colorSpace: THREE.SRGBColorSpace,
    minFilter: THREE.LinearFilter,
    magFilter: THREE.LinearFilter
  });
  const size = new THREE.Vector2();
  const uniforms = {
    paint: { value: target.texture },
    texel: { value: new THREE.Vector2() },
    density: { value: 1 }
  };
  const material = new THREE.ShaderMaterial({
    uniforms, depthTest: false, depthWrite: false, toneMapped: false,
    vertexShader: `
      varying vec2 loc;
      void main() {
        loc = uv;
        gl_Position = vec4(position.xy, 0., 1.);
      }`,
    fragmentShader: `
      uniform sampler2D paint;
      uniform vec2 texel;
      uniform float density;
      varying vec2 loc;

      // Work in approximate perceptual space for the pigment mixing. Dark
      // eyes and cool shadow colours then receive the same edge protection.
      vec3 samplePigment(vec2 p) {
        return sqrt(max(texture2D(paint, p).rgb, vec3(0.)));
      }
      float lightness(vec3 c) { return dot(c, vec3(.28, .59, .13)); }
      float hash(vec2 p) {
        vec3 q = fract(vec3(p.xyx) * vec3(.1031, .1030, .0973));
        q += dot(q, q.yzx + 33.33);
        return fract((q.x + q.y) * q.z);
      }
      float softNoise(vec2 p) {
        vec2 i = floor(p), f = fract(p);
        f = f*f*(3.-2.*f);
        return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),
                   mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
      }
      // Overlapping rows of irregular, tapered paint deposits. Moving the row
      // starts independently breaks the tiled look of a regular stroke atlas.
      vec3 bristles(vec2 p, vec2 tangent, float lengthPx, float widthPx, float salt) {
        vec2 normal = vec2(-tangent.y, tangent.x);
        vec2 q = vec2(dot(p,tangent)/lengthPx, dot(p,normal)/widthPx);
        q.y += .19*sin(q.x*2.2+salt)+.12*sin(q.x*4.1+salt*.4);
        q.x += 3.*hash(vec2(floor(q.y),salt));
        vec2 cell = floor(q);
        float seed = hash(cell+salt);
        vec2 a = fract(q)-.5;
        float taper = 1.-smoothstep(.18,.5,abs(a.x));
        float w = (.20+.22*seed)*(.34+.66*taper);
        float mask = taper*(1.-smoothstep(w*.54,w,abs(a.y)));
        float ridge = exp(-50.*abs(a.y-w*.46))-exp(-38.*abs(a.y+w*.5));
        return vec3(mask*(2.*seed-1.),ridge*taper,mask*(hash(cell+salt+9.)-.5));
      }
      void main() {
        vec2 dp = texel*density;
        vec2 p = loc/dp;
        vec3 base = samplePigment(loc);
        vec3 l = samplePigment(loc-vec2(dp.x*1.5,0));
        vec3 r = samplePigment(loc+vec2(dp.x*1.5,0));
        vec3 d = samplePigment(loc-vec2(0,dp.y*1.5));
        vec3 u = samplePigment(loc+vec2(0,dp.y*1.5));
        vec2 g = vec2(lightness(r-l),lightness(u-d));
        float edge = length(g);
        // Open expanses receive broad, flowing strokes. Near an edge, turn
        // those strokes parallel to the boundary instead of dragging across it.
        float regional = softNoise(p/52.)-.5;
        float angle = -.19 + 1.35*regional + .39*(softNoise(p/17.)-.5);
        vec2 flow = vec2(cos(angle),sin(angle));
        vec2 contour = vec2(-g.y,g.x)/max(edge,.0001);
        if(dot(contour,flow)<0.) contour = -contour;
        vec2 direction = normalize(flow + contour*(2.4*smoothstep(.012,.13,edge)));
        vec2 axis = direction*dp;
        float jitter = softNoise(p/8.);
        vec3 left = samplePigment(loc-axis*(1.4+2.3*jitter));
        vec3 right = samplePigment(loc+axis*(1.4+2.3*(1.-jitter)));
        float wl = .28*(1.-smoothstep(.025,.115,length(left-base)));
        float wr = .28*(1.-smoothstep(.025,.115,length(right-base)));
        vec3 c = (base+wl*left+wr*right)/(1.+wl+wr);
        // A slowly changing brush direction prevents all marks on a lake or
        // hillside from falling in the same parallel run.
        vec2 brush = vec2(cos(angle),sin(angle));
        vec3 broad = bristles(p,brush,16.,4.7,17.);
        vec2 finer = normalize(brush+vec2(-brush.y,brush.x)*.2);
        vec3 fine = bristles(p+vec2(19.,7.),finer,7.1,2.2,53.);
        float protect = 1.-.77*smoothstep(.05,.24,edge);
        float relief = broad.x*.044 + broad.y*.032 + fine.x*.021 + fine.y*.013;
        float hue = broad.z*.026 + fine.z*.012;
        c += protect*(vec3(relief)+vec3(hue,.10*hue,-.83*hue));
        // Canvas tooth is sparse and subordinate to the pigmented brush marks.
        float tooth = sin(p.x*2.34+.12*sin(p.y*.92))*sin(p.y*2.61);
        c += .0016*tooth;
        float highlight = smoothstep(.78,.995,lightness(base));
        c = mix(c,base,.25*highlight);
        c = clamp(c,0.,1.);
        gl_FragColor = vec4(c*c,1.);
        #include <colorspace_fragment>
      }`
  });
  const geometry = new THREE.PlaneGeometry(2, 2);
  const screen = new THREE.Scene();
  const quad = new THREE.Mesh(geometry, material);
  quad.frustumCulled = false;
  screen.add(quad);
  const view = new THREE.Camera();
  return {
    render() {
      renderer.getDrawingBufferSize(size);
      if (size.x < 1 || size.y < 1) return;
      if (target.width !== size.x || target.height !== size.y) target.setSize(size.x,size.y);
      uniforms.texel.value.set(1/size.x,1/size.y);
      uniforms.density.value = renderer.getPixelRatio();
      const previous = renderer.getRenderTarget();
      renderer.setRenderTarget(target);
      renderer.render(scene,camera);
      renderer.setRenderTarget(previous);
      renderer.render(screen,view);
    },
    dispose() {
      target.dispose();
      material.dispose();
      geometry.dispose();
    }
  };
}
