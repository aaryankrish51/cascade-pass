# Cascade Pass · Forest mountain drive

Use a WebGL2 browser with hardware acceleration enabled. Use Node.js 22.12+ or Node.js 24 and npm. From this directory run

```sh
npm ci
npm run dev
```

Open the local URL Vite prints. Run `npm run build` to check types and build for production.

Click **Start Drive**, press Enter or use the gamepad Start button. Press Esc to pause and release the mouse. Click Resume Drive or press Enter to continue. The gamepad Start button toggles pause. The pause menu also includes a controls guide.

Open **Settings** from the start or pause menu to adjust mouse and steering sensitivity, master volume, car volume and music. Use **Preview Sound** to check the mix. Changes save in this browser when local storage is available. If gamepad startup leaves audio silent, click the game window or press a key to enable browser audio.

Move the mouse horizontally to orbit 360° or vertically to adjust elevation. No button needs to be held. Scroll to zoom. If your browser blocks mouse capture or you started with a controller, click the game canvas to request capture again. Without capture, rotation stops at the window edge. Touchscreens retain drag controls. Your selected view follows the car until you double-click the game canvas, press C or reset the car.

| Action | Keyboard | Standard gamepad |
| --- | --- | --- |
| Accelerate | W / ↑ | RT |
| Brake, then reverse | S / ↓ | LT |
| Steer | A D / ← → | Left stick |
| Rear handbrake | Space | A / Cross |
| Reset | R | Y / Triangle |

Press a controller button with the tab focused to activate it.

## Driving the pass

Follow the painted road over both bridges and back to the start. The first waterfall is on the left. Slow to around 35–40 km/h before tight bends marked with yellow chevrons. Reset returns the car to the first approach without restarting the weather cycle.

The 3.23 km road loop sits inside a 5 km × 5 km mountain landscape. Terrain colliders cover the central 2 km × 2 km, including the pavement, shoulders and off-road hills. Guardrails and nearby tree trunks also have colliders. The car resets five metres before the outer collision boundary. Distant terrain, wildlife, small rocks, foliage and water are scenery. Use R if you leave the route. Falling below the world triggers a reset.

## Environment tuning

Road paint and wheel tracks use metre-based coordinates in `src/world/pavement.ts`. The double yellow lines, edge paint and reflectors are visual. Gravel shoulders have sloping collision surfaces outside the original pavement. The corrugated rails use simple collision boxes to keep impacts smooth.

Edit `src/world/config.ts` and reload the browser.

- Change `trees` for the number of planting attempts, `seed` for their layout, and `treeDistance` and `detailDistance` for visibility in meters. The renderer reduces resolution and foliage range after sustained low frame rates. The 45 FPS threshold is a target.
- The weather cycles through sun, cloud, rain and fog. Each phase lasts 180–300 seconds including a 30-second transition. For quick inspection use 12 for both weather limits and 4 for the transition. Keep the transition shorter than the minimum duration. Wet asphalt uses HDR reflections and has unchanged grip.
- The route uses closed spline control points in meters. Keep bridge approaches aligned with the river near x = 0 and z = ±300. Waterfalls are upstream of those crossings. Changes to road width, elevation, river profile or control points require retesting clearance.
- Run `npm test` for timing, acceleration and cornering checks followed by a headless Rapier lap with automatic steering at about 40 km/h. It checks route completion, lateral error and loss of all wheel contact. It does not benchmark rendering.

All game assets load locally. See [asset credits](CREDITS.md).

## Driving pace

The speedometer uses game time. At the default `drivingRate` of 2 in `src/core/loop.ts`, 90 km/h covers 50 metres of road per real second, matching the original 180 km/h pace. Full throttle on a flat straight reaches a displayed 100 km/h in about eight real seconds. Hills and frame stalls can change this time. Weather and FPS use real time.

## Vehicle tuning

Edit `config` in `src/vehicle/controller.ts` and change one value at a time.

- Increase `grip` to raise the tire friction limit. Lower `lateral` for a looser response to sideways motion.
- Increase `stiffness` for less sag. Increase `compression` to resist bumps and `rebound` to settle oscillation. Rest length and travel are in meters.
- `engine` is force in newtons per driven wheel. All four wheels drive. Force tapers to zero at `maxSpeed` in m/s. Drag lowers actual top speed.
- Brake settings are impulse limits per wheel per physics tick. Steering lock is in radians. Higher `speedSensitivity` reduces lock at speed. Raise `steeringRate` for quicker turn-in and `returnRate` for quicker release and countersteering.

## Solstice GT

The original exterior model is built in Three.js from curved body panels, clearcoat paint, dark glass and separate wheel assemblies. The game animates the suspension, steering, wheel rotation and brake lights using Rapier. The original chassis collider and handling settings are retained.

Open [the static model](models/Solstice-GT.glb) in Blender or a glTF viewer. The model uses metres and faces negative Z in glTF. Use an HDR environment to see reflections. Run `npm run export-car -- models/Solstice-GT.glb` to regenerate it after changing the procedural geometry.
