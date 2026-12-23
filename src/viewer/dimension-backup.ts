import { dimensionWriter, openDimensions, type SavedDimension } from '../sdk/engineering'
import type { Part } from '../sdk/contracts'

/** One explicitly enabled local copy per geometry. Never overwrite another tab's newer copy. */
export async function dimensionBackup(store:Pick<Storage,'getItem'|'setItem'|'removeItem'>,parts:readonly Part[],signal:AbortSignal) {
  const writer=await dimensionWriter(parts,signal)
  signal.throwIfAborted()
  const key='kerfmesh.dimension-backup.'+writer.geometry
  let last=store.getItem(key)
  function check() {
    signal.throwIfAborted()
    if (store.getItem(key)!==last) throw Error('Local copy changed. Reopen recovery to refresh.')
  }
  return {
    exists:()=>last!==null,
    save(rows:SavedDimension[]) {
      check()
      if (!rows.length) return
      const data=JSON.stringify(writer.encode(rows))
      store.setItem(key,data)
      last=data
    },
    async read() {
      check()
      if (!last) throw Error('No local copy.')
      const data=last
      const rows=await openDimensions(parts,new Blob([data]),signal)
      check()
      if (last!==data) throw Error('Local copy changed. Try again.')
      return rows
    },
    clear() {
      check()
      store.removeItem(key)
      last=null
    }
  }
}
