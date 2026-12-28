# Contrato de arte

Qué exige la app de los archivos de `Art/`. Se generan con `ArtStudio/`; `python3 ArtStudio/comprobar.py` revisa lo básico y las pruebas de Swift, lo demás.

## Formato
GLB comprimido con gzip (`.glb.gz`), Y hacia arriba, 1 unidad = 1 metro, la criatura mira a +Z con los pies en y = 0. `Art/manifest.json` lista cada archivo con `sha256`: es lo que renueva la copia del teléfono.

## Criaturas (33, `creatures/<formID>.glb.gz`)
- 19 clips obligatorios: `Idle Walk Run Happy Sad Sleep Eat Drink Pet Sick Wave Jump Dance Bathe Curious Evolve Wake Blink Reject`. Opcionales en uso: `Birth Talk Sit LookAround`.
- `Walk` y `Run` sin avance propio. Los que se repiten enlazan el último fotograma con el primero.
- Mallas `fur`, `trim`, dos ojos y boca. Las expresiones salen de una lámina que dibuja `Web/js/creature.js`.
- Enganches `socket_head`, `socket_mouth`, `socket_hand_L`, `socket_hand_R`, `socket_back`.

## Parcelas (8, `worlds/lot_<bioma>.glb.gz`)
- Anclas `anchor_*` para cada sitio de uso y, con `_look`, hacia dónde mira. Las que faltan hacen que el motor rechace el modelo.
- `extras.ground`: rejilla de por dónde se puede andar. La calcula `world.py`.
- `mover_ball`, `mover_duck` y `mover_meal`: objetos que mueve `Web/js/fx.js`.

- Actividades: `anchor_garden_bed_N`, `anchor_site_<obra>` con `_look` y `_edge`, y `_seat` donde se sienta. `life.glb.gz` lleva cultivos, obras por fases y herramientas.
- Clips de trabajo: `Dig Water Pick Hammer Stir Paint Sweep Read Strum Fish Tinker Sip Swing Gaze`.

## Juegos con sitio propio (`play/`)
- `out_forest`, `out_beach` y `out_market` (`.glb.gz`): los sitios de fuera. En los datos de la raíz llevan `sites` (dónde está cada cosa y dónde se pone la criatura), `ground` (la cuadrícula por la que se anda), `lamps`, `anchors`, `wide`, `decks` y `sky`. Cada pieza de historia lleva `story`, `from` y `to`: se ve desde un paso hasta otro.
- `pond_<bioma>.glb.gz` y `cook_<bioma>.glb.gz`: el estanque y la cocina. `play.glb.gz`: piezas sueltas por nombre (`fish_*`, `frog_*`, `cut_*`, `pot`, `knife`, `toque`, `sponge`, `shower`, `brush`, `cup`), en el origen y con su tamaño real.
- El baño busca sobre la malla dónde poner cada mancha y los dientes usan `socket_mouth`: valen para cualquier forma.

## Avisos del motor a la escena
`bath:on`, `bath:off`, `teeth:on`, `teeth:off`, `flush`, `ball:on`, `ball:off`, `swap:<forma>` y `thanks:<cuidado>`. Las reglas siguen en Swift: la escena solo los representa.
