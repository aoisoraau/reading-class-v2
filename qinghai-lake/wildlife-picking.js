export function makeAnimalPicker(T,scene){
  const targets=[],subjects=new Map(),hits=[];
  const probe=new T.Raycaster(),right=new T.Vector3(),up=new T.Vector3();
  const angleSamples=12;
  const animalKinds=new Set(['swan','crane','duck','lark','fish']);
  function scan(){
    scene.traverseVisible(object=>{
      if(!object.isMesh||object.material.opacity<.12)return;
      let root=object;
      while(root&&!root.userData.lakeSubject)root=root.parent;
      if(!root||!animalKinds.has(root.userData.lakeSubject))return;
      if(object.isInstancedMesh)object.computeBoundingSphere();
      targets.push(object);subjects.set(object,root.userData.lakeSubject);
    });
  }
  function first(raycaster){
    hits.length=0;
    raycaster.intersectObjects(targets,false,hits);
    return hits[0];
  }
  return function pick(raycaster,paddingRadians=0){
    targets.length=0;subjects.clear();scan();
    if(!targets.length)return null;
    const hit=first(raycaster);
    if(hit)return subjects.get(hit.object);
    const radius=Math.min(.045,Math.max(0,paddingRadians));
    if(!radius)return null;
    const dir=raycaster.ray.direction;
    right.set(0,Math.abs(dir.y)<.9?1:0,Math.abs(dir.y)<.9?0:1).cross(dir).normalize();
    up.crossVectors(dir,right);
    probe.ray.origin.copy(raycaster.ray.origin);probe.near=raycaster.near;probe.far=raycaster.far;
    probe.layers.mask=raycaster.layers.mask;probe.camera=raycaster.camera;
    for(const ring of [.45,1]){
      const spread=Math.tan(radius*ring);
      let best=null;
      for(let i=0;i<angleSamples;i++){
        const a=2*Math.PI*i/angleSamples;
        probe.ray.direction.copy(dir).addScaledVector(right,Math.cos(a)*spread).addScaledVector(up,Math.sin(a)*spread).normalize();
        const candidate=first(probe);
        if(candidate&&(!best||candidate.distance<best.distance))best=candidate;
      }
      if(best)return subjects.get(best.object);
    }
    return null;
  };
}

export async function makeStillAnimalPicker(){
  const [T,{addWildlife}]=await Promise.all([import('./vendor/three.module.js'),import('./wildlife.js?v=shore-birds2')]);
  const scene=new T.Scene();
  const pose=addWildlife(T,scene,{geometryOnly:true});
  const pick=makeAnimalPicker(T,scene);
  let lastStation,lastTime;
  return (raycaster,stationMeters=0,timeSeconds=0,paddingRadians=0)=>{
    if(stationMeters!==lastStation||timeSeconds!==lastTime){
      pose(timeSeconds,stationMeters,timeSeconds);
      scene.updateMatrixWorld(true);
      lastStation=stationMeters;lastTime=timeSeconds;
    }
    return pick(raycaster,paddingRadians);
  };
}
