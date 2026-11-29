import {makeAnimalPicker} from './wildlife-picking.js';

const terrain=new Set(['meadow','lake','mountain','sky','road']);
export function makeSubjectPicker(T,scene,animalPick=makeAnimalPicker(T,scene)){
  const ray=new T.Raycaster(),point=new T.Vector2();
  return function subject(camera,{u,v,height,paddingPx=5,pixel},station,time){
    if(![u,v].every(x=>Number.isFinite(x)&&x>=0&&x<=1))return null;
    const roots=[];
    scene.traverseVisible(o=>{if(o.isMesh&&terrain.has(o.userData.lakeSubject))roots.push(o)});
    camera.updateMatrixWorld(true);ray.setFromCamera(point.set(2*u-1,1-2*v),camera);
    ray.far=Infinity;
    const hit=ray.intersectObjects(roots,false)[0],kind=hit?.object.userData.lakeSubject||'sky';
    if(hit&&kind!=='lake')ray.far=hit.distance+.035;
    const padding=2*Math.tan(camera.fov*Math.PI/360)*Math.max(0,paddingPx)/Math.max(1,height||768);
    const animal=animalPick(ray,padding,station,time);if(animal)return animal;
    const [r,g,b]=pixel||[0,0,0];
    // The vista paints the farther blue lake across the low mountain apron.
    if((kind==='mountain'||kind==='road')&&pixel&&ray.ray.direction.y<-.001&&b-r>48&&g-r>23&&b-g>22)return 'lake';
    if(kind==='sky'){
      return pixel&&r>102&&g>110&&r>b*.78&&g>b*.84?'cloud':'sky';
    }
    if(kind==='meadow'||(kind==='lake'&&hit.distance<9)){
      if(pixel&&r>88&&g>65&&r>g*.94&&b<g*.61&&r-b>53)return 'flower';
      if(pixel&&b>r*1.14&&b>g*1.035)return 'lake';
      if(kind==='lake'&&pixel&&g>r*1.12&&g>b*1.36&&hit.distance<6)return 'meadow';
    }
    return kind;
  };
}

export function samplePaint(canvas,u,v){
  const x=Math.max(0,Math.min(canvas.width-1,Math.floor(u*canvas.width)));
  const y=Math.max(0,Math.min(canvas.height-1,Math.floor(v*canvas.height)));
  const tile=document.createElement('canvas');tile.width=tile.height=3;
  const ctx=tile.getContext('2d',{willReadFrequently:true});
  ctx.drawImage(canvas,Math.max(0,Math.min(canvas.width-3,x-1)),Math.max(0,Math.min(canvas.height-3,y-1)),3,3,0,0,3,3);
  const rgba=ctx.getImageData(0,0,3,3).data;
  return [0,1,2].map(c=>[rgba[4+c],rgba[12+c],rgba[16+c],rgba[20+c],rgba[28+c]].sort((a,b)=>a-b)[2]);
}
