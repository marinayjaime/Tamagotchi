// Art coordinates use fractions of the original background image. See calibration notes in INTEGRATION.md.
export const SCENES={
 mistwood:{
   id:'mistwood',name:'Refugio de las hojas',description:'Un viejo árbol, madera cálida y un rincón para leer.',image:'assets/mistwood.webp',empty:'assets/mistwood-empty.webp',ambient:'#b8c991',
   spawn:[.53,.61],floor:[[.47,.40],[.63,.40],[.79,.44],[.91,.51],[.87,.58],[.72,.68],[.70,.74],[.33,.74],[.29,.68],[.17,.60],[.23,.54],[.32,.48],[.45,.46]],
   anchors:{feed:[.32,.52],water:[.30,.57],play:[.56,.62],care:[.51,.62],sleep:[.78,.46]},
   lamps:[[.397,.192,.15],[.474,.126,.15],[.873,.24,.14],[.10,.55,.09]],
   calibration:{origin:[.53,.61],worldOrigin:[0,0],xAxis:[.048,.018],zAxis:[-.042,.036]}
 },
 pearlcove:{
   id:'pearlcove',name:'Gruta de Nácar',description:'Conchas, piedra cálida y la luz que llega del mar.',image:'assets/pearlcove.webp',empty:'assets/pearlcove-empty.webp',ambient:'#dbc6a3',
   spawn:[.54,.64],floor:[[.48,.35],[.64,.35],[.75,.39],[.70,.46],[.67,.51],[.81,.57],[.86,.60],[.74,.65],[.63,.76],[.33,.75],[.25,.60],[.32,.51],[.43,.44]],
   anchors:{feed:[.66,.40],water:[.71,.43],play:[.57,.66],care:[.52,.59],sleep:[.45,.45]},
   lamps:[[.46,.11,.14],[.73,.16,.13],[.10,.28,.09],[.16,.65,.085],[.93,.40,.1]],
   calibration:{origin:[.52,.58],worldOrigin:[0,0],xAxis:[.056,.018],zAxis:[-.044,.052]}
 },
 starlitgrove:{
   id:'starlitgrove',name:'El observatorio de Lucero',description:'Un refugio de nogal bajo un cielo de estrellas.',image:'assets/starlitgrove.webp',empty:'assets/starlitgrove-empty.webp',ambient:'#a6aeb4',
   spawn:[.51,.62],floor:[[.40,.465],[.58,.45],[.64,.50],[.73,.50],[.83,.56],[.85,.61],[.71,.69],[.66,.74],[.37,.77],[.23,.68],[.17,.61],[.23,.57],[.35,.53]],
   anchors:{feed:[.77,.56],water:[.75,.59],play:[.52,.64],care:[.47,.61],sleep:[.29,.56]},
   lamps:[[.51,.19,.15],[.58,.15,.13],[.28,.27,.12],[.10,.40,.12],[.84,.68,.10],[.53,.38,.09]],
   calibration:{origin:[.51,.61],worldOrigin:[0,0],xAxis:[.05,.017],zAxis:[-.045,.037]}
 }
};
export const SCENE_ORDER=Object.keys(SCENES);
