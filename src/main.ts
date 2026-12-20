import { loadPreferences } from "./core/preferences";
import { sound } from "./audio/sound";
import { settingsPanel } from "./ui/settings";
import { config as landscape } from "./world/config";
import { menu } from "./ui/menu";
import { Speedometer } from "./ui/speed";
import R from "@dimforge/rapier3d-compat";
import { graphics } from "./core/renderer";
import { input } from "./core/input";
import { loop, step, drivingRate } from "./core/loop";
import { Controller } from "./vehicle/controller";
import { carModel } from "./vehicle/car";
import { chase } from "./camera/chase";
import { mountain } from "./world/world";
import { hud } from "./ui/hud";

async function start() {
  await R.init();
  const world = new R.World({ x: 0, y: -9.81, z: 0 });
  world.timestep = step;
  const view = graphics(),
    { scene, camera, render } = view;
  const park = mountain(view, world);
  const model = carModel();
  scene.add(model.root);
  const settings = loadPreferences();
  const audio = sound(settings);
  settingsPanel(settings, audio);
  const follow = chase(camera, view.canvas, settings);
  const playing = menu(view.canvas, follow.cancelDrag, audio.play);
  let load = 0,
    hand = false;
  let meter = new Speedometer();
  let car = new Controller(world, park.spawnPose),
    snap = true;
  model.capture(car, true);
  loop(
    () => {
      const controls = input();
      const pos = car.body.translation();
      if (
        controls.restart ||
        pos.y < -55 ||
        Math.max(Math.abs(pos.x), Math.abs(pos.z)) > landscape.driveRadius - 5
      ) {
        // Rebuild to clear wheel impulses as well as rigid body velocity.
        world.removeVehicleController(car.vehicle);
        world.removeRigidBody(car.body);
        meter = new Speedometer();
        car = new Controller(world, park.spawnPose);
        model.capture(car, true);
        snap = true;
      }
      const before = car.body.translation();
      car.step(controls, settings.steering / 100);
      hand = controls.hand;
      load = hand || car.vehicle.wheelBrake(0) ? 0 : Math.abs(controls.drive);
      const after = car.body.translation();
      meter.advance(before.x, before.z, after.x, after.z);
      model.capture(car);
    },
    (alpha, dt) => {
      audio.update(car.speed, load, hand);
      model.draw(alpha);
      park.update(dt, model.root.position);
      follow.update(model.root, car.speed * drivingRate, dt, snap);
      snap = false;
      hud(meter.sample(alpha, dt * drivingRate), dt);
      render(model.root.position);
    },
    playing,
  );
}
start();
