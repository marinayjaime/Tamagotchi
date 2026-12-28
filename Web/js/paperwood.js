/**
 * Optional Paperwood V4 presentation for the real NIDO game.
 * The existing Stage remains the owner of the only engine.frame() call,
 * commands, model registration, the house, inventory and garden.
 * No demo state is used. Missing or unsupported modes stay in 3D.
 */
import { createArtAdapter } from '../../ArtDirectionV4/src/engine-adapter.js';
import { SCENES } from '../../ArtDirectionV4/src/scenes.js';
import { resolveForm } from '../../ArtDirectionV4/src/catalog.js';
import { worldToRoom, clampPolygon, dist } from '../../ArtDirectionV4/src/geometry.js';

const SUPPORTED_CLIPS = new Set(['Idle','Walk','Run','Eat','Drink','Sleep','Pet','Happy','Rest','Jump','Dance','Evolve','Sniff','Look','Caress']);
export function canPresentPaperwood({ enabled=true, biome, formID, lineage, frame, clip, blocked=false }) {
  if (!enabled || blocked || !SCENES[biome] || !resolveForm(formID, lineage) || !frame || frame.length < 16 || frame[1] <= 0 ||
      !Number.isFinite(frame[2]) || !Number.isFinite(frame[4]) || !SUPPORTED_CLIPS.has(clip)) return false;
  const scene = SCENES[biome], point = worldToRoom(frame[2],frame[4],scene.calibration);
  // Never teleport the creature into an illustration when it is actually outside.
  return dist(point,clampPolygon(point,scene.floor)) < .012;
}
export function attachPaperwood(native, {snapshot, clipNames=[], onError=console.warn, adapterFactory=createArtAdapter}={}) {
  const canvas=document.createElement('canvas');
  canvas.id='paperwood-stage';canvas.setAttribute('aria-hidden','true');
  Object.assign(canvas.style,{position:'fixed',inset:'0',width:'100%',height:'calc(100% + var(--gap, 0px))',display:'block',pointerEvents:'none',visibility:'hidden'});
  native.canvas.after(canvas);
  const originalVisibility=native.canvas.style.visibility;
  let disposed=false, active=false, loaded=null, pending=null, failedKey=null, seq=0, enabled=true;
  const art=adapterFactory(canvas,{clipNames,manual:true,onError});
  const painter=art.stage;
  const original={
    pick:native.pick, bubbleAnchor:native.bubbleAnchor, drag:native.drag,
    setZoom:native.setZoom, setOrbit:native.setOrbit, attend:native.attend
  };
  function show(on){const want=!!on;if(active===want)return;active=want;canvas.style.visibility=active?'visible':'hidden';native.canvas.style.visibility=active?'hidden':originalVisibility;document.documentElement.classList.toggle('paperwood-live',active);}
  function reset(){painter.resetView();}
  // Preserve the real app's existing tap and care commands. Translate selection
  // only while the 2D layer is visible. Unsupported world picks never use 3D raycasts
  // through an illustration, because that would select invisible objects.
  native.pick=function(x,y){return active?(painter.hit(x,y)?.type==='pet'?'pet':null):original.pick.call(this,x,y);};
  native.bubbleAnchor=function(who){return active&&(!who||who===native.fx.pet)?painter.bubbleAnchor():original.bubbleAnchor.call(this,who);};
  native.drag=function(dx,dy){if(!active)return original.drag.call(this,dx,dy);painter.pan=[painter.pan[0]+dx,painter.pan[1]+dy];painter.updateTransform();};
  native.setZoom=function(factor){if(!active)return original.setZoom.call(this,factor);painter.setZoom(1/factor);};
  native.setOrbit=function(delta){if(!active)return original.setOrbit.call(this,delta);}; // fixed illustrated projection
  native.attend=function(x,y,stroking){if(!active)return original.attend.call(this,x,y,stroking);if(stroking && painter.clock-(painter.lastStroke??-10)>.22){painter.lastStroke=painter.clock;painter.emote('heart');}};
  function present(frame,dt) {
    if(disposed)return false;
    try{
      const data=snapshot?.()||{},clip=frame&&clipNames[frame[7]];
      if(!canPresentPaperwood({...data,frame,clip,enabled})){
        show(false);return false;
      }
      const key=data.biome+'|'+data.formID+'|'+(data.lineage||'');
      if(pending){show(false);return false;}
      if(loaded!==key){
        show(false);
        if(failedKey!==key){
          pending=key;const ticket=++seq;
          art.apply({...data,phase:data.phase==='dawn'?'dusk':data.phase}).then(result=>{
            if(disposed||seq!==ticket)return;
            pending=null;if(result.ok){loaded=key;failedKey=null;reset();}else{failedKey=key;onError('Paperwood: '+result.reason);}
          }).catch(error=>{if(seq===ticket){pending=null;failedKey=key;onError(error);}});
        }
        return false;
      }
      // The exact frame from Stage.tick is consumed once. No game tick/poll/command.
      painter.motion=!data.reduceMotion;
      painter.clock+=Math.max(0,Math.min(.05,dt||0));
      art.setPhase(data.phase==='dawn'?'dusk':data.phase);
      art.frame(frame);
      painter.effects=painter.effects.filter(effect=>painter.clock-effect.start<1.6);
      painter.draw();show(true);return true;
    }catch(error){show(false);onError(error);return false;}
  }
  return {
    present,
    get active(){return active;},
    enable(value){enabled=!!value;if(!enabled)show(false);else failedKey=null;},
    close(){if(disposed)return;disposed=true;seq++;show(false);art.destroy();canvas.remove();for(const [name,fn] of Object.entries(original))native[name]=fn;}
  };
}
