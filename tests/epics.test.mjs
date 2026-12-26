import test from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'

const register = readFileSync('EPICS.md','utf8')
const rows = register.split('\n').filter(line => /^\| E\d+ \|/.test(line))
  .map(line => line.split('|').slice(1,-1).map(field => field.trim()))
const states = ['Partial','Planned','Deferred','Example','Accepted']

test('the epic register preserves the original 26 scopes, supplier review and eight platform/add-in scopes and reconciles its status counts', () => {
  assert.deepEqual(rows.map(row => row[0]), Array.from({length:35}, (_,i) => 'E' + i))
  const counts = states.map(state => rows.filter(row => row[2] === state).length)
  assert.ok(register.includes('| ' + states.join(' | ') + ' |\n'))
  assert.ok(register.includes('| ' + counts.join(' | ') + ' |\n'))
  assert.equal(rows[21][2],'Example')
  assert.match(rows[26][1],/Engineering Tool Friction/)
  for (let i=1;i<=4;i++) assert.ok(register.includes('**S26.'+i+' ·'))
  assert.match(rows[28][1], /Interior Designer add-in/)
  for (const id of ['ADD-01','ADD-02','INPUT-01','PHY-01','PHY-02','PHY-03','INT-01','COST-01','LIB-01','CAP-01','CAP-02','CAP-03','CAP-04','CAP-05']) assert.ok(register.includes(id),id)
})

test('every epic identifies its scope, evidence or dependency, and an exit check', () => {
  for (const row of rows) {
    const [id,scope,state,evidence,gate] = row
    assert.equal(row.length,5,id)
    assert.ok(states.includes(state),id)
    assert.ok(scope.includes('S' + id.slice(1) + '.') || (id === 'E24' && scope.includes('§19')),id)
    assert.ok(evidence && gate,id)
    const links = [...evidence.matchAll(/\[[^\]]+\]\(([^)]+)\)/g)]
    if (state === 'Partial' || state === 'Accepted') assert.ok(links.length,id)
    for (const [,link] of links) {
      const [path,anchor] = link.split('#')
      assert.ok(existsSync(path), id + ' missing evidence ' + path)
      if (anchor !== undefined) {
        const headings = [...readFileSync(path,'utf8').matchAll(/^#{1,6} (.+)$/gm)]
        const ids = headings.map(([,title]) => title.trim().toLowerCase().replace(/[^\p{L}\p{N} _-]/gu,'').replaceAll(' ','-'))
        assert.ok(ids.includes(anchor), id + ' missing heading ' + link)
      }
    }
    if (state === 'Accepted') assert.match(evidence,/\d{4}-\d{2}-\d{2}.*\[.*\]\(.+\)/,id)
  }
})
