import { momentAboutAxis, type RigidBody, type Vector3SI } from '../src/sdk/engineering'

export interface MountedGear {
  readonly body: RigidBody
  readonly teeth: number
  readonly shaftPointM: Vector3SI
}

/**
 * Example application logic for two ideal external gears on fixed parallel
 * shafts. Both angles are measured about the same positive direction.
 * The caller supplies a verified mesh and the initial engaged configuration.
 */
export class ExternalGearPair {
  readonly ratio: number
  readonly inputInertiaKgM2: number

  constructor(driver: MountedGear, follower: MountedGear, shaftDirection: Vector3SI) {
    for (const gear of [driver, follower]) {
      if (!Number.isSafeInteger(gear.teeth) || gear.teeth <= 0) throw Error('Invalid tooth count')
    }
    this.ratio = -driver.teeth / follower.teeth
    const aboutShaft = (gear: MountedGear) => momentAboutAxis(gear.body, gear.shaftPointM, shaftDirection)
    this.inputInertiaKgM2 = aboutShaft(driver) + this.ratio ** 2 * aboutShaft(follower)
    if (!Number.isFinite(this.inputInertiaKgM2)) throw Error('Inertia exceeds calculation range')
  }

  follow(inputDeltaRad: number, inputSpeedRadS: number) {
    const deltaRad = inputDeltaRad * this.ratio
    const speedRadS = inputSpeedRadS * this.ratio
    if (![deltaRad, speedRadS].every(Number.isFinite)) throw Error('Invalid motion')
    return { deltaRad, speedRadS }
  }
}
