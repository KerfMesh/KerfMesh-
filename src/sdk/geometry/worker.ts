import { scanClearance, type MotionRange, type RangeReport } from './motion-range'
import { meshClearance, type ClearanceQuery, type ClearanceReport } from './clearance'
import { evaluate, preview, type Request, type Result } from './features'

self.onmessage = (event: MessageEvent<Request | Omit<Request,'b'> | (ClearanceQuery & {range?:MotionRange})>) => {
  let result: Result | ReturnType<typeof preview> | ClearanceReport[] | RangeReport
  try {
    const query = event.data
    if ('surfaces' in query) {
      result = query.range ? scanClearance(query, query.range, completed => self.postMessage({completed}))
        : meshClearance(query)
    } else result = 'b' in query ? evaluate(query) : preview(query.a, query.cut)
  } catch (e) {
    result = { error: e instanceof Error ? e.message : 'Could not measure these features.' }
  }
  self.postMessage(result)
}
