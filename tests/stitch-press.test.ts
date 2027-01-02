import assert from 'node:assert/strict'
import test from 'node:test'
import { fabricProbe } from '../src/lib/physics/puncture'
import { drawn, penPose, pitch, separation, yarnRoute, type Point } from '../src/lib/stitch/path'
import { captureMargin, createPressTest, experiments, maxPresses, nominal, pressPhase,
  sourcePen, type Experiment, type PressFrame, type StitchSettings } from '../src/lib/stitch/press'

function near(actual:number,expected:number,tolerance=1e-9) {
  assert.ok(Math.abs(actual-expected)<=tolerance,actual+' vs '+expected)
}

function run(mode:Experiment, custom:Partial<StitchSettings>={}) {
  const press=createPressTest(mode,custom)
  let prior=press.state, maxFeedN=0, maxWorkMJ=0, attempts=0
  while (!press.state.failure && press.state.completed<maxPresses) {
    prior=press.state
    const s=press.step()
    assert.ok(++attempts<=press.settings.steps*maxPresses)
    assert.ok(s.completed>=prior.completed && s.completed<=prior.completed+1)
    assert.ok(s.reloads>=prior.reloads && s.reloads<=prior.reloads+1)
    assert.ok(s.feedMM>=prior.feedMM)
    near(s.feedMM,pitch*(s.cycle+s.pose.feed))
    if(s.completed>prior.completed) {
      assert.ok(!s.failure && s.phase===1 && s.completed===s.reloads)
      near(s.feedMM,s.completed*pitch)
    }
    maxFeedN=Math.max(maxFeedN,s.feedLoadN)
    maxWorkMJ=Math.max(maxWorkMJ,s.workMJ)
  }
  const last=press.state
  assert.equal(press.step(),last)
  assert.equal(press.step(),last)
  if(last.failure) {
    assert.equal(last.completed,prior.completed)
    if(last.failure==='Feed foot slipped') {
      near(last.feedMM,prior.feedMM)
      assert.equal(last.thread,prior.thread)
      assert.equal(last.pose,prior.pose)
    }
  }
  return {last,maxFeedN,maxWorkMJ}
}

test('tip force, irreversible puncture, shaft friction and withdrawal work use SI units',()=>{
  const p=fabricProbe({stiffness:2000,damping:1,ruptureN:1,dragN:.1})
  const approach=p.step(-.001,.01)
  assert.equal(approach.pierced,false)
  near(approach.forceN,0)
  near(approach.workJ,0)
  const touch=p.step(.0002,.01)
  near(touch.forceN,.0002*2000+.0012/.01)
  near(touch.indentation,.0002)
  const cut=p.step(.0006,.01)
  assert.equal(cut.pierced,true)
  near(cut.peakN,1)
  const advance=p.step(.001,.01)
  near(advance.forceN,.1)
  near(advance.workJ-cut.workJ,.0004*.1)
  const exit=p.step(-.001,.01)
  assert.ok(exit.pierced && exit.indentation<1e-8)
  near(exit.forceN,0)
  // The sub-step ending outside the swatch must still pay for the part inside.
  near(exit.workJ-advance.workJ,.001*.1)
  assert.throws(()=>p.step(.001,0))
  assert.throws(()=>p.step(NaN,.01))
  assert.throws(()=>fabricProbe({stiffness:0,damping:0,ruptureN:1,dragN:.1}))
})

function distinct(points:Point[]) {
  return points.filter((p,i)=>!i || separation(p,points[i-1])>1e-10)
}

test('the return pose and entire free and locked thread route join across presses',()=>{
  const h=nominal.thicknessMM
  near(pitch,4.2)
  near(separation(penPose(1).eye,penPose(0).eye),0)
  near(separation(penPose(1).jaw,penPose(0).jaw),0)
  for(let n=0;n<maxPresses;n++) {
    const a=yarnRoute(n,1,h), b=yarnRoute(n+1,0,h)
    const first=distinct(a.path), next=distinct(b.path)
    assert.equal(first.length,next.length)
    for(let i=0;i<first.length;i++) near(separation(first[i],next[i]),0)
    near(a.freeMM+a.lockedMM,b.freeMM+b.lockedMM)
    assert.ok(b.lockedMM>=a.lockedMM)
    const before=yarnRoute(n,.31-1e-8,h), after=yarnRoute(n,.31,h)
    // Lateral deflection to the pickup seat changes length by under 2 microns.
    near(drawn(before.path),drawn(after.path),.002)
    near(separation(after.path[after.eyeAt],penPose(.31).eye),0)
    assert.ok(after.path.some(p=>separation(p,penPose(.31).jaw)<1e-10))
  }
})

const sub=(a:Point,b:Point):Point=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]]
const dot=(a:Point,b:Point)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2]
const clamp=(x:number)=>Math.min(1,Math.max(0,x))

// Minimize |a+t(b-a) - c-s(d-c)| on the two closed segments. If the
// unconstrained closest points lie outside, reproject at the endpoint.
function segmentGap(a:Point,b:Point,c:Point,d:Point) {
  const u=sub(b,a),v=sub(d,c),w=sub(a,c)
  const uu=dot(u,u),uv=dot(u,v),vv=dot(v,v),uw=dot(u,w),vw=dot(v,w)
  const det=uu*vv-uv*uv
  let t=det>1e-16?clamp((uv*vw-vv*uw)/det):0
  const s=vv>0?clamp((t*uv+vw)/vv):0
  t=uu>0?clamp((s*uv-uw)/uu):0
  return Math.hypot(w[0]+t*u[0]-s*v[0], w[1]+t*u[1]-s*v[1], w[2]+t*u[2]-s*v[2])
}

test('the incoming loop clears the previous loop during pickup, spreading and feed',()=>{
  near(segmentGap([0,0,0],[1,0,0],[.5,-1,0],[.5,1,0]),0)
  near(segmentGap([0,0,0],[1,0,0],[2,1,0],[3,1,0]),Math.SQRT2)
  // Only test the two separate loops. Their shared connecting thread,
  // which joins both ends, is excluded from this centerline distance check.
  for(let k=Math.ceil(.31*nominal.steps);k<=nominal.steps;k++) {
    const {path,seamEnd,eyeAt}=yarnRoute(1,k/nominal.steps,nominal.thicknessMM)
    let min=Infinity
    for(let i=1;i<seamEnd-1;i++) for(let j=seamEnd;j<eyeAt-1;j++)
      min=Math.min(min,segmentGap(path[i],path[i+1],path[j],path[j+1]))
    assert.ok(min>=sourcePen.strandMM,'Loop centerlines '+min+' mm apart at step '+k)
  }
})

function checkMaterial(s:PressFrame,prior:PressFrame,initialM:number) {
  const f=s.thread
  near(initialM+f.paidM+f.extensionM,f.pathM+f.lockedM+f.takeUpM+f.slackM)
  assert.ok(!f.empty && !f.slip && !f.broken)
  assert.ok(f.loadN<=f.gripN && f.tensionN>0)
  assert.ok(f.extensionM>0 && f.slackM<1e-9)
  assert.ok(f.paidM>=prior.thread.paidM && f.lockedM>=prior.thread.lockedM)
  near(f.takeUpM+2*f.strokeM,nominal.takeUpMM/1000)
  near(f.pathM+f.lockedM,prior.thread.pathM+prior.thread.lockedM,.001)
}

function checkTiming(s:PressFrame,prior:PressFrame) {
  if(s.pose.grip) {
    assert.ok(s.contact.every(c=>c.pierced))
    const {gripLegs}=yarnRoute(s.cycle,s.phase,nominal.thicknessMM,s.pose)
    near(s.thread.loadN,gripLegs*s.thread.tensionN)
    assert.ok(gripLegs>=0 && gripLegs<=2)
  }
  if(s.reloads>prior.reloads) {
    assert.ok(!s.pose.grip && s.pose.span>1.1 && s.pose.release===1)
    assert.ok(2*s.thread.tensionN<=nominal.keeperN)
  }
  if(s.feedMM>prior.feedMM) {
    assert.ok(s.pose.tip.every(tip=>tip>0))
    assert.ok(s.feedLoadN<=nominal.footMu*nominal.clampN)
  }
}

test('twelve nominal presses retain material, reload after transfer and advance only with tips clear',()=>{
  const press=createPressTest()
  const p=press.settings, stages=new Set<string>()
  assert.equal(maxPresses,12)
  near(press.state.thread.gripN,2*p.jawMu*p.padNPerMM*(p.padMM-(sourcePen.seatMM-sourcePen.strandMM)/2))
  const startTime=press.state.thread.timeS
  let start=press.state.thread, recoveredM=0
  for(let i=0;i<p.steps*maxPresses;i++) {
    const prior=press.state,s=press.step()
    assert.equal(s.failure,'')
    assert.equal(s.completed,Math.floor((i+1)/p.steps))
    checkMaterial(s,prior,press.initialM)
    checkTiming(s,prior)
    stages.add(pressPhase(s.phase))
    recoveredM+=Math.max(0,s.thread.takeUpM-prior.thread.takeUpM)
    assert.ok(s.workMJ<=p.inputN*p.travelMM*p.efficiency)
    near(s.feedMM,pitch*(s.cycle+s.pose.feed))
    if(s.phase===1) {
      assert.equal(s.reloads,s.completed)
      near(s.thread.timeS-startTime,s.drive.elapsedS)
      // Speed regulation bounds the fastest cycle. Starting the wheel costs time.
      assert.ok(s.drive.elapsedS>p.periodS*s.completed)
      assert.ok(s.drive.elapsedS<p.periodS*s.completed+.01)
      assert.ok(recoveredM>.003)
      const paid=s.thread.paidM-start.paidM
      assert.ok(paid>.01)
      // Once two loops are in flight, each press should pay out one settled loop.
      if(s.completed>2) near(paid,s.thread.lockedM-start.lockedM,.0001)
      start=s.thread
      recoveredM=0
    }
  }
  const last=press.state
  assert.equal(stages.size,7)
  assert.equal(last.completed,12)
  assert.equal(last.reloads,12)
  near(last.feedMM,50.4)
  assert.ok(last.thread.paidM>.28 && last.thread.paidM<.32)
  assert.equal(press.step(),last)
})

test('the preset stop reasons are distinct and a failed press cannot add a stitch',()=>{
  const cases:Record<Exclude<Experiment,'revised'>,[RegExp,number]>={
    locked:[/locked/,0],cutA:[/A disconnected/,0],cutB:[/B disconnected/,0],
    jam:[/Guide stop/,0],stall:[/stalled/,0],noGuide:[/could not enter/,0],
    original:[/No pinch/,0], weak:[/slipped in jaws/,0], loose:[/slack/i,0],
    skid:[/foot slipped/i,0], misaligned:[/missed/,0], thick:[/missed/,0],
    short:[/Reel exhausted/,2], low:[/energy/,0], snag:[/still open/,1],
  }
  for(const mode of Object.keys(experiments) as Experiment[]) {
    if(mode==='revised') continue
    const [reason,completed]=cases[mode]
    const {last}=run(mode)
    assert.match(last.failure,reason,mode)
    assert.equal(last.completed,completed,mode)
    if(mode==='short') near(last.thread.paidM,.045)
    if(mode==='original') near(last.thread.gripN,0)
  }
})

test('small changes in assumed geometry, force or friction can reverse a nominal result',()=>{
  const base=captureMargin(nominal)
  assert.ok(base>.027 && base<.028)
  near(captureMargin({...nominal,offsetMM:.03}),base-.03)
  const changes:[Partial<StitchSettings>,RegExp][]=[
    [{offsetMM:.03},/missed/],[{thicknessMM:1.2},/missed/],
    [{inputN:500,ruptureN:70},/stalled/],[{inputN:500,ruptureN:70,torqueNm:1},/puncture/],[{breakN:.17},/broke/],
    [{jawMu:.2},/slipped in jaws/],[{keeperN:.02},/Keeper overloaded/],
    [{clampN:2.8},/foot slipped/i],[{feedResistanceN:.37},/foot slipped/i],
    [{periodS:.2},/did not reach/i],[{periodS:.5},/foot slipped/i],[{brakeNm:.0001},/slack/i],
  ]
  for (const [params,reason] of changes) {
    const {last}=run('revised',params)
    assert.match(last.failure,reason,JSON.stringify(params))
    assert.equal(last.completed,0)
  }
  const partial=run('revised',{inputN:7.0}).last
  assert.equal(partial.completed,1)
  assert.match(partial.failure,/energy/)
})

test('halving the time step preserves the outcome and converges on the same forces and work',()=>{
  const coarse=run('revised',{steps:360}), fine=run('revised',{steps:720})
  assert.equal(coarse.last.completed,12)
  assert.equal(fine.last.completed,12)
  near(coarse.last.thread.paidM,fine.last.thread.paidM,.0001)
  near(coarse.last.thread.peakN,fine.last.thread.peakN,.001)
  near(coarse.maxFeedN,fine.maxFeedN,.003)
  near(coarse.maxWorkMJ,fine.maxWorkMJ,.15)
  assert.ok(fine.maxFeedN>1.14 && fine.maxFeedN<nominal.footMu*nominal.clampN)
  assert.ok(fine.last.thread.peakN>.28 && fine.last.thread.peakN<.31)
})

test('invalid stored settings cannot start a study',()=>{
  assert.throws(()=>createPressTest('ghost' as Experiment))
  for(const p of [{thicknessMM:.01},{periodS:.01},{inputN:NaN},{efficiency:1.01},
    {steps:1},{steps:200.5},{steps:9000},{brakeNm:-.001},{jawMu:Infinity}])
    assert.throws(()=>createPressTest('revised',p))
})
