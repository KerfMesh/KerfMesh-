import { evaluate, outline, type Request, type Result } from './features'

self.onmessage = (event: MessageEvent<Request | Omit<Request,'b'>>) => {
  let result: Result | { outline: ReturnType<typeof outline> }
  try {
    const query = event.data
    result = 'b' in query ? evaluate(query) : { outline: outline(query.a, query.cut) }
  } catch (e) {
    result = { error: e instanceof Error ? e.message : 'Could not measure these features.' }
  }
  self.postMessage(result)
}
