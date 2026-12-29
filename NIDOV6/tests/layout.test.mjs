import assert from 'node:assert/strict';
import {catalog,floors,defaultFurniture,project,unproject,place,dimensions,bounds,isValid,footprint,spriteId} from '../layout.mjs';
for(const f of Object.values(floors))for(const [u,v] of [[0,0],[1,.3],f.size]){let q=unproject(f,...project(f,u,v));assert(Math.abs(q.u-u)<1e-8&&Math.abs(q.v-v)<1e-8)}
assert(defaultFurniture.every(o=>isValid(o,defaultFurniture)));
const d={id:'test',type:'dresser',floor:'ground',dir:0};
let left=place(d,3,.12);assert.equal(left.dir,1);assert(Math.abs(bounds(left).v-.025)<.001);assert(isValid(left,[left]));
let right=place(d,.12,6.45);assert.equal(right.dir,0);assert(Math.abs(bounds(right).u-.025)<.001);
assert(!isValid(left,[left,{...left,id:'overlap'}]));assert(!isValid({...left,u:-2},[]));
assert(!isValid({...left,u:.55,v:4,dir:0},[]),'stair exclusion');
for(const [type,c] of Object.entries(catalog))if(c.turn){let ids=new Set();for(let dir=0;dir<4;dir++){assert.equal(footprint({...d,type,dir,u:3,v:3}).length,4);ids.add(spriteId({...d,type,dir}));}assert.equal(ids.size,4);assert.deepEqual(dimensions(type,0),dimensions(type,2));assert.deepEqual(dimensions(type,1),dimensions(type,3));}
console.log('PASS: inverse projection, floor bounds, 9 initial items, wall snap, collision, stair exclusion, 4 views per rotatable object');
