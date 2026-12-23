export function formatMass(kg: number) {
  const scaled = kg < 1 ? kg * 1000 : kg
  return (scaled < 0.005 ? scaled.toExponential(3) : scaled.toLocaleString('en-US',
    { minimumFractionDigits: 2, maximumFractionDigits: 2 })) + (kg < 1 ? ' g' : ' kg')
}

export function saveReport(filename: string, record: object) {
  downloadBlob(filename,new Blob([JSON.stringify(record, null, 2)], { type: 'application/json' }))
}

export function downloadBlob(filename:string,blob:Blob) {
  const link = document.createElement('a')
  link.href = URL.createObjectURL(blob)
  link.download = filename
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 1000)
}

export function formatWeight(n: number | null) {
  if (n === null) return '—'
  return (n && (n < 0.001 || n > 1e6) ? n.toExponential(3) : +n.toFixed(4)) + ' N'
}
