import { scanClearance, type MotionRange, type RangeReport } from './motion-range'
import { meshClearance, type ClearanceQuery, type SurfaceQuery, type ClearanceReport } from './clearance'
import { linkedPreview, recheckMesh, type RevisionQuery } from './feature-link'
import { linkedPair, recheckPair, type PairQuery } from './pair-link'
import { type preview, type Request, type Result } from './features'

self.onmessage = async (event: MessageEvent<PairQuery | RevisionQuery | Request | Omit<Request,'b'> | SurfaceQuery | (ClearanceQuery & {range?:MotionRange})>) => {
  let result: Result | ReturnType<typeof preview> | ClearanceReport[] | RangeReport
  try {
    const query = event.data
    if ('pair' in query) {
      self.postMessage(await recheckPair(query))
      return
    }
    if ('revision' in query) {
      self.postMessage(await recheckMesh(query))
      return
    }
    if ('surfaces' in query) {
      result = 'range' in query && query.range ? scanClearance(query, query.range, completed => self.postMessage({completed}))
        : meshClearance(query)
    } else result = 'b' in query ? await linkedPair(query) : await linkedPreview(query.a, query.cut)
  } catch (e) {
    result = { error: e instanceof Error ? e.message : 'Could not measure these features.' }
  }
  self.postMessage(result)
}
