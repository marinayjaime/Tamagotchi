/**
 * Adapter for the existing NIDO WASM game. Does not access/save GameCore and does
 * not own engine.frame(), poll(), timestamps or gameplay actions.
 * Existing app remains responsible for model registration, house/yard state, and
 * its command API. This renderer is a visual consumer until a proper Stage2D
 * migration removes GLB-only dependencies from the game scene director.
 */
import {PainterStage} from './painter.js';
import {SCENES} from './scenes.js';
import {resolveForm} from './catalog.js';
export function createArtAdapter(canvas,{onIntent,clipNames= [],onError=console.error,manual=false}={}){
 const stage=new PainterStage(canvas,{preview:false,onIntent,onError,manual});
 let lastScene=null,lastForm=null,lastPhase='day',generation=0;
 return {
  stage,
  // Call with app's already-normalized game state; supply biome explicitly.
  // Never guess a biome or replace a missing asset silently.
  async apply({biome,formID,lineage,phase='day',visible=true}){
   const seq=++generation;const resolved=resolveForm(formID,lineage);
   if(!SCENES[biome]||!resolved)return{ok:false,reason:!SCENES[biome]?'missingBiome':'missingForm',biome,formID};
   const jobs=[];
   if(lastScene!==biome)jobs.push(stage.setScene(biome));
   if(lastForm!==formID)jobs.push(stage.setForm(formID,lineage));
   try{await Promise.all(jobs);if(seq!==generation)return{ok:false,reason:'superseded'};lastScene=biome;lastForm=formID;lastPhase=phase;stage.setPhase(phase);stage.setVisible(visible);return{ok:true,visualForm:resolved.id,legacy:resolved.id!==formID};}
   catch(error){onError(error);return{ok:false,reason:'assetFailed',error:String(error)}}
  },
  // Existing game's animation frame must be forwarded exactly once per frame.
  frame(frame){stage.applyEngineFrame(frame,clipNames)},
  setPhase(phase){lastPhase=phase;stage.setPhase(phase)},
  get phase(){return lastPhase},
  getAnchor(){return stage.bubbleAnchor()},
  pick(x,y){return stage.hit(x,y)},
  worldPoint(x,y){return stage.unproject(x,y)},
  project(x,z){return stage.projection(x,z)},
  destroy(){generation++;stage.destroy()}
 };
}
