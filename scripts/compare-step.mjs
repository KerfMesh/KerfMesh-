// This deliberately compares a newly exported and re-read file, not just cached observations.
import {execFileSync} from 'node:child_process'
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {fixture,spec} from '../src/addins/assembly/model.ts'
import {openStudy} from '../src/sdk/studies.ts'
import {exchangeCheck} from '../src/sdk/exchange-check.ts'
const read=file=>readFileSync('examples/assembly-v1/'+file,'utf8')
const observed=JSON.parse(execFileSync('python',['scripts/fixture-step.py'],{encoding:'utf8'}))
assert.deepEqual(observed,JSON.parse(read('step-observed.json')))
const report=fixture(openStudy(spec,read('fixture.kmassembly')))
const paths={rail:'fixture/rail',left:'fixture/rail/left',right:'fixture/rail/right'}
const aliases=new Map([[paths.left,'fixture/4/left'],[paths.right,'fixture/4/right']])
const comparison=exchangeCheck(report,paths,observed,aliases)
assert.equal(comparison.geometryMatches,true)
assert.equal(comparison.rows.filter(x=>x.renamed).length,2)
assert.deepEqual(observed.missingInPartialCopy,['standard@1'])
console.log(JSON.stringify(comparison,null,2))
