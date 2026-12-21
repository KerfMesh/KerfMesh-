import { evaluate, preview, type Request, type Result } from './features'

self.onmessage = (event: MessageEvent<Request | Omit<Request,'b'>>) => {
  let result: Result | ReturnType<typeof preview>
  try {
    const query = event.data
    result = 'b' in query ? evaluate(query) : preview(query.a, query.cut)
  } catch (e) {
    result = { error: e instanceof Error ? e.message : 'Could not measure these features.' }
  }
  self.postMessage(result)
}
