import test from 'node:test'
import assert from 'node:assert/strict'
import {auditDrive,compileDrive,driveBalance,motorArc,stepCoordinate,type Transmission} from '../src/sdk/mechanism'
import {createPressTest, type Experiment} from '../src/lib/stitch/press'

function near(x:number,y:number,tol=1e-8) {
  assert.ok(Math.abs(x-y)<=tol,x+' vs '+y)
}
test('directed joints identify detached islands even when a second branch is intact',()=>{
  const bodies=['shaft','gear','a','b','c']
  const links=[{from:'shaft',to:'gear'},{from:'gear',to:'a'},{from:'b',to:'c'},{from:'c',to:'b'}]
  assert.deepEqual(auditDrive(bodies,'shaft',links).disconnected,['b','c'])
  for(const extra of [{from:'shaft',to:'shaft'},{from:'shaft',to:'absent'},links[0]])
    assert.throws(()=>auditDrive(bodies,'shaft',[...links,extra]))
  assert.throws(()=>auditDrive([...bodies,'a'],'shaft',links))
  assert.throws(()=>auditDrive(bodies,'missing',links))
})

test('captured cam and lever reflect inertia and force through the signed ratio',()=>{
  const bodies=[{id:'input',inertia:2},{id:'gear',inertia:4},{id:'ram',inertia:8},{id:'tool',inertia:3,rest:.009}]
  const edges:Transmission[]=[
    {kind:'revolute',from:'input',to:'gear',ratio:-.5},
    {kind:'cam',from:'gear',to:'ram',liftM:q=>.01*Math.sin(q)},
    {kind:'slide',from:'ram',to:'tool',ratio:2}]
  const drive=compileDrive(bodies,'input',edges)
  near(drive.sample(Math.PI).tool,-.02)
  const r=drive.reflect(0,{tool:10})
  near(r.inertia,2+4*.5**2+8*.005**2+3*.01**2)
  near(r.resistance,.1)
  const cut=compileDrive(bodies,'input',edges.slice(0,-1))
  near(cut.sample(Math.PI).tool,.009)
  near(cut.reflect(0,{tool:10}).resistance,0)
  near(cut.reflect(0).inertia,r.inertia-3*.01**2)
  assert.throws(()=>compileDrive(bodies,'input',[...edges,{kind:'fixed',from:'gear',to:'tool'}]))
  assert.throws(()=>compileDrive(bodies,'input',[{kind:'pin',from:'input',to:'ram',rodM:.002,radiusM:.004,offsetM:0}]))
})

test('a swept guide stops at first contact even when both end positions are clear',()=>{
  const drive=compileDrive([{id:'wheel',inertia:1},{id:'cam',inertia:0,limits:[-.1,.05]}],
    'wheel',[{kind:'cam',from:'wheel',to:'cam',liftM:q=>.1*Math.sin(q)}])
  for(const [a,b,limit] of [[0,Math.PI,Math.PI/6],[Math.PI,0,5*Math.PI/6]]) {
    const s=drive.sweep(a,b)
    assert.equal(s.hit,'cam')
    near(s.q,limit)
    assert.ok(drive.sample(s.q).cam<=.05)
  }
  assert.throws(()=>drive.sweep(Math.PI/2,Math.PI))
})

test('torque and work agree with a constant-inertia shaft and a speed-limited start',()=>{
  const p={speedRadS:0,deltaRad:.5,torqueLimitNm:4,resistanceNm:2,inertiaBefore:1,inertiaAfter:1,speedLimitRadS:5}
  const a=motorArc(p)
  near(a.speedRadS,Math.sqrt(2))
  near(a.workJ,.5*a.speedRadS**2+p.resistanceNm*p.deltaRad)
  const x=stepCoordinate({q:0,speed:0},a.dt,(_,w)=>driveBalance(4,0,0,1,2,w).acceleration)
  near(x.speed,a.speedRadS)
  near(x.q,p.deltaRad)
  const governed=motorArc({...p,speedLimitRadS:1})
  near(governed.speedRadS,1)
  near(governed.dt,.75)
  near(governed.workJ,1.5)
  assert.ok(motorArc({...p,torqueLimitNm:2}).stalled)
  assert.throws(()=>motorArc({...p,deltaRad:NaN}))
  assert.throws(()=>driveBalance(2,0,0,-1,0,0))
})

test('with no drive or a locked spindle all arms, cloth and reel remain at rest',()=>{
  for(const mode of ['locked','revised'] as const) {
    const t=createPressTest(mode,mode==='revised'?{torqueNm:0}:{})
    const initial=t.state
    for(let k=0;k<501;k++) {
      const s=t.step()
      near(s.drive.angleRad,0)
      near(s.drive.elapsedS,0)
      assert.equal(s.thread,initial.thread)
      assert.deepEqual(s.pose,initial.pose)
      assert.equal(s.completed+s.reloads+s.feedMM,0)
    }
  }
})

test('removing each wrist link isolates its needle and cannot count a reload',()=>{
  for(const mode of ['cutA','cutB'] as const) {
    const t=createPressTest(mode),cut=mode==='cutA'?'a':'b',live=cut==='a'?'b':'a'
    assert.ok(t.state.drive.disconnected.includes(cut))
    let max=0
    for(let k=0;k<t.settings.steps;k++) {
      const s=t.step()
      near(s.pose[cut],10.5)
      max=Math.max(max,10.5-s.pose[live])
      if(s.failure) break
    }
    near(max,10.5)
    assert.ok(t.state.drive.angleRad>1.8)
    assert.match(t.state.failure,/disconnected/)
    assert.ok(!t.state.pose.captured)
    assert.equal(t.state.completed+t.state.reloads,0)
  }
})

function first(mode:Experiment,steps=360,torqueNm?:number) {
  const t=createPressTest(mode,torqueNm===undefined?{steps}:{steps,torqueNm})
  for(let i=0;i<steps&&!t.state.failure;i++) {
    const s=t.step(),q=s.drive.angleRad
    near(Math.hypot(4.4*Math.sin(q),48+4.4*Math.cos(q)-s.drive.crankY),13.4)
    assert.ok(s.drive.torqueNm<=t.settings.torqueNm)
    near(s.phase,q/(2*Math.PI))
  }
  return t.state
}

test('the stop and insufficient torque halt motion before a stitch, without advancing the clock on retry',()=>{
  for(const steps of [180,360,720]) {
    const j=first('jam',steps)
    near(j.pose.a,6)
    near(j.drive.speedRadS,0)
    assert.match(j.failure,/stop/)
    assert.equal(j.completed+j.reloads,0)
  }
  const weak=first('stall')
  assert.ok(weak.drive.angleRad>0 && weak.drive.torqueNm<weak.drive.loadNm)
  assert.equal(weak.drive.speedRadS,0)
  assert.match(weak.failure,/stalled/)
  const normal=first('revised'),slower=first('revised',360,.02)
  assert.equal(normal.completed,1)
  assert.equal(slower.completed,1)
  assert.ok(slower.drive.elapsedS>normal.drive.elapsedS)
  assert.ok(normal.drive.peakNm>weak.drive.torqueNm)
})

test('contact between two driven parts stops relative travel and rejects an invalid gap',()=>{
  const bodies=['wheel','left','right'].map(id=>({id,inertia:1}))
  const joints:Transmission[]=[
    {kind:'slide',from:'wheel',to:'left',ratio:.005},
    {kind:'slide',from:'wheel',to:'right',ratio:-.01,offset:.03}]
  const pair={id:'nose',gapM:(r:Record<string,number>)=>r.right-r.left-.003}
  const drive=compileDrive(bodies,'wheel',joints,[pair])
  const p=drive.sweep(0,3)
  assert.equal(p.hit,'nose')
  near(p.q,1.8)
  near(pair.gapM(drive.sample(p.q)),0)
  assert.throws(()=>compileDrive(bodies,'wheel',joints,[{id:'x',gapM:()=>NaN}]).sweep(0,1))
  const t=createPressTest('revised',{inputN:0})
  const before=t.state
  assert.match(t.step().failure,/energy/)
  assert.equal(t.state.pose,before.pose)
  assert.equal(t.state.drive.angleRad,0)
  assert.equal(t.state.thread,before.thread)
})
