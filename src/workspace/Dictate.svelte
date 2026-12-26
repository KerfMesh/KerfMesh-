<script lang="ts">
 import {onDestroy} from 'svelte'
 type Dictation={
  lang:string;start:()=>void;abort:()=>void
  onend:()=>void;onerror:()=>void
  onresult:(e:{results:{0:{0:{transcript:string}}}})=>void
 }
 type Constructor=new()=>Dictation
 const browser=window as Window & {SpeechRecognition?:Constructor;webkitSpeechRecognition?:Constructor}
 const Speech=browser.SpeechRecognition??browser.webkitSpeechRecognition
 let {text,change}:{text:string;change:(s:string)=>void}=$props()
 let active=$state.raw<Dictation>(),status=$state('')
 function stop(){
  const speech=active
  active=undefined
  speech?.abort()
 }
 onDestroy(stop)
 function listen(){
  if(active){stop();return}
  if(!Speech)return
  const before=text
  status=''
  try{
   const speech=active=new Speech()
   speech.lang='en-IN'
   speech.onerror=()=>{
    if(active!==speech)return
    active=undefined
    status='Could not hear your request. Type it or use keyboard dictation.'
   }
   speech.onend=()=>{if(active===speech)active=undefined}
   speech.onresult=e=>{
    if(active!==speech)return
    const spoken=e.results[0][0].transcript.trim()
    active=undefined
    const combined=[before,spoken].filter(Boolean).join(' ')
    if(before!==text){status='Request changed. Dictate again.';return}
    if(combined.length>200){status='Use a shorter request (200 characters).';return}
    change(combined)
    status='Check the transcript and units before sending.'
   }
   speech.start()
  }catch{active=undefined;status='Use keyboard dictation or type your request.'}
 }
</script>
{#if Speech}
 <div><button type="button" onclick={listen}>{active?'Stop':'Dictate'}</button>
  <small role="status">{active?'Listening…':status||'Your browser may send speech to its voice service.'}</small>
 </div>
{:else}
 <small>Use your keyboard microphone or type a request.</small>
{/if}
<style>
 div{display:flex;gap:8px;align-items:center}
 button{min-height:40px;flex:none}
</style>
