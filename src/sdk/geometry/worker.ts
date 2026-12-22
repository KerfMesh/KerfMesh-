import { meshClearance, type ClearanceQuery, type ClearanceReport } from './clearance'
import { evaluate, preview, type Request, type Result } from './features'

self.onmessage = (event: MessageEvent<Request | Omit<Request,'b'> | ClearanceQuery>) => {
  let result: Result | ReturnType<typeof preview> | ClearanceReport[]
  try {
    const query = event.data
    result = 'surfaces' in query ? meshClearance(query) : 'b' in query ? evaluate(query) : preview(query.a, query.cut)
  } catch (e) {
    result = { error: e instanceof Error ? e.message : 'Could not measure these features.' }
  }
  self.postMessage(result)
}
