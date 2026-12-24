// Compare two revisions, or compare a revision to the working copy.
// Only changes from unchecked to checked are permitted for a closure batch.
import {execFileSync} from 'node:child_process'
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'

function entries(rev){
 if(rev&&!/^[a-f0-9]{7,40}$|^HEAD(?:~[0-9]+)?$/i.test(rev))throw Error('Use a commit hash or HEAD.')
 const text=rev?execFileSync('git',['show',rev+':ROADMAP.md'],{encoding:'utf8'}):readFileSync('ROADMAP.md','utf8')
 return Array.from(text.matchAll(/^- \[([ xX])\] (.+)$/gm),m=>({name:m[2],open:m[1]===' '}))
}
const [, ,base,count,tip]=process.argv
if(!base||!/^\d+$/.test(count))throw Error('Usage: node scripts/roadmap-audit.mjs BASE EXPECTED_CLOSURES [TIP]')
const old=entries(base),current=entries(tip)
assert.ok(old.length>0)
assert.equal(old.length,current.length,'Checklist length changed')
const closed=[]
old.forEach(({name,open},i)=>{
 assert.equal(current[i].name,name,'Checklist text or order changed at entry '+(i+1))
 assert.ok(open||!current[i].open,'Reopened '+name)
 if(open&&!current[i].open)closed.push(name)
})
assert.equal(closed.length,Number(count))
const remaining=rows=>rows.filter(row=>row.open).length
console.log(old.length+' entries preserved. Open '+remaining(old)+' → '+remaining(current)+'. Closed '+closed.length+'.')
for(const name of closed)console.log('✓ '+name)
