// Separate writer and reader builds avoid testing a single wrapper against itself.
import { OcctKernel } from '/writer/index.js'

self.onmessage = async () => {
  const kernel = await OcctKernel.init()
  try {
    const solid = kernel.makeBox(40, 30, 25)
    const volume = kernel.getVolume(solid)
    const step = new TextEncoder().encode(kernel.exportStep(solid)).buffer
    kernel.release(solid)
    const first = kernel.makeCylinder(5, 20)
    const second = kernel.makeCylinder(7, 20)
    const shifted = kernel.translate(second, 35, 12, 0)
    const pair = kernel.makeCompound([first, shifted])
    const curved = new TextEncoder().encode(kernel.exportStep(pair)).buffer
    for (const handle of [pair, shifted, second, first]) kernel.release(handle)
    if (kernel.shapeCount !== 0) throw Error('Writer leaked a shape')
    self.postMessage({ step, volume, curved }, [step, curved])
  } finally {
    kernel[Symbol.dispose]()
  }
}
