import R from "@dimforge/rapier3d-compat";
import { Vector3, Quaternion, MathUtils } from "three";
import type { input } from "../core/input";
export const config = {
  mass: 1100,
  radius: 0.34,
  rest: 0.36,
  travel: 0.2,
  stiffness: 34,
  compression: 4,
  rebound: 5,
  grip: 2,
  lateral: 1,
  engine: 566,
  brake: 55,
  handbrake: 120,
  reverseFactor: 0.44,
  maxSpeed: 65,
  reverseSpeed: 5,
  steering: 0.61,
  steeringRate: 5,
  returnRate: 7,
  speedSensitivity: 0.0115,
  drag: 0.012,
  angularDamping: 0.65,
};
const c = config;
export const mounts = [-1.34, 1.34].flatMap((z) =>
  [-0.89, 0.89].map((x) => new Vector3(x, 0.18, z)),
);
export class Controller {
  body: R.RigidBody;
  vehicle: R.DynamicRayCastVehicleController;
  steer = 0;
  speed = 0;
  world: R.World;
  constructor(
    world: R.World,
    spawn: { position: Vector3; rotation: Quaternion },
  ) {
    this.world = world;
    // Keep mass low relative to the visual cabin to limit roll in corners.
    this.body = world.createRigidBody(
      R.RigidBodyDesc.dynamic()
        .setTranslation(spawn.position.x, spawn.position.y, spawn.position.z)
        .setRotation(spawn.rotation)
        .setLinearDamping(c.drag)
        .setAngularDamping(c.angularDamping)
        .setCanSleep(false),
    );
    world.createCollider(
      R.ColliderDesc.cuboid(0.96, 0.21, 2.05).setMass(c.mass),
      this.body,
    );
    const v = (this.vehicle = world.createVehicleController(this.body));
    v.indexUpAxis = 1;
    v.setIndexForwardAxis = 2;
    mounts.forEach((point, i) => {
      v.addWheel(
        point,
        { x: 0, y: -1, z: 0 },
        { x: 1, y: 0, z: 0 },
        c.rest,
        c.radius,
      );
      v.setWheelMaxSuspensionTravel(i, c.travel);
      v.setWheelSuspensionStiffness(i, c.stiffness);
      v.setWheelSuspensionCompression(i, c.compression);
      v.setWheelSuspensionRelaxation(i, c.rebound);
      v.setWheelFrictionSlip(i, c.grip);
      v.setWheelSideFrictionStiffness(i, c.lateral);
    });
  }
  step({ drive, hand, steer }: ReturnType<typeof input>, sensitivity = 1) {
    const dt = this.world.timestep,
      v = this.vehicle;
    const velocity = new Vector3().copy(this.body.linvel());
    const speed = Math.hypot(velocity.x, velocity.z);
    const forward = velocity.dot(
      new Vector3(0, 0, -1).applyQuaternion(
        new Quaternion().copy(this.body.rotation()),
      ),
    );
    // Opposite input brakes until nearly stopped. Brake values are impulse limits per wheel.
    const braking = drive * forward < 0 && Math.abs(forward) > 0.35;
    const limit = drive < 0 ? c.reverseSpeed : c.maxSpeed;
    const force =
      hand || braking
        ? 0
        : drive *
          c.engine *
          (drive < 0 ? c.reverseFactor : 1) *
          Math.max(0, 1 - (forward / limit) ** 2);
    // Reduce steering lock with speed to bound lateral acceleration.
    this.steer = MathUtils.damp(
      this.steer,
      MathUtils.clamp(
        (-steer * c.steering * sensitivity) /
          (1 + c.speedSensitivity * speed ** 2),
        -c.steering,
        c.steering,
      ),
      // Release and countersteer promptly without snapping the wheels straight.
      steer === 0 || steer * this.steer > 0
        ? c.returnRate
        : c.steeringRate * sensitivity,
      dt,
    );
    for (let i = 0; i < 4; i++) {
      v.setWheelSteering(i, i < 2 ? this.steer : 0);
      v.setWheelEngineForce(i, force);
      v.setWheelBrake(
        i,
        hand && i >= 2 ? c.handbrake : braking ? Math.abs(drive) * c.brake : 0,
      );
    }
    v.updateVehicle(dt);
    this.world.step();
    // Report ground speed after integration, excluding vertical suspension motion.
    const { x, z } = this.body.linvel();
    this.speed = Math.hypot(x, z);
  }
}
