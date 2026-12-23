'use strict';
const $=id=>document.getElementById(id);
const el=(tag,cls,text,lang)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!=null)n.textContent=text;if(lang)n.lang=lang;return n};
const store={get(k,d){try{return localStorage.getItem('fr.'+k)??d}catch{return d}},set(k,v){try{localStorage.setItem('fr.'+k,v);return true}catch{return false}},del(k){try{localStorage.removeItem('fr.'+k)}catch{}}};

/* ---------- speaking ---------- */
let voice=null;
function pickVoice(){const v=(window.speechSynthesis?.getVoices()||[]).filter(v=>/^fr/i.test(v.lang));voice=v.find(x=>/premium|enhanced|natural|google/i.test(x.name)&&/FR/.test(x.lang))||v.find(x=>/fr[-_]FR/i.test(x.lang))||v[0]||null}
if(window.speechSynthesis){pickVoice();speechSynthesis.onvoiceschanged=pickVoice}
function speak(text,slow,done){if(!window.speechSynthesis){done?.();return}
 ear.stop();speechSynthesis.cancel();const u=new SpeechSynthesisUtterance(text.replace(/…|\.\.\./g,', '));u.lang='fr-FR';if(voice)u.voice=voice;
 u.rate=slow?.5:+store.get('rate','0.8');let ended=false;const fin=()=>{if(!ended){ended=true;done?.()}};u.onend=fin;u.onerror=fin;speak.keep=u;speechSynthesis.speak(u)}

/* ---------- listening: never cuts the learner off; keeps going until they tap Done ---------- */
const SR=window.SpeechRecognition||window.webkitSpeechRecognition;
const ear={on:false,rec:null,
 start(lang,{text,state,error}){
  this.stop();if(!SR){error('Speech recognition is not available in this browser. Type instead, or use the microphone key on your keyboard.');return}
  window.speechSynthesis?.cancel();
  const run={parts:[],alts:[],fails:0};this.on=true;this.run=run;const self=this;
  const live=()=>self.on&&self.run===run;
  const listen=()=>{if(!live())return;const r=self.rec=new SR();r.lang=lang;r.interimResults=true;r.maxAlternatives=5;r.continuous=false;let final='',interim='',began=Date.now(),fatal=false;
   r.onresult=e=>{if(!live())return;final='';interim='';const alts=[];for(const res of e.results){if(res.isFinal){final+=res[0].transcript+' ';for(let i=1;i<res.length;i++)alts.push(res[i].transcript)}else interim+=res[0].transcript}
    run.pendingAlts=alts;run.interim=interim;run.fails=0;text([...run.parts,final,interim].join(' ').replace(/\s+/g,' ').trim(),[...run.alts,...alts])};
   r.onerror=e=>{if(!live())return;const m={'not-allowed':'The microphone is blocked. Allow it in your browser settings for this site, then try again.','service-not-allowed':'Speech recognition is switched off. On iPhone, turn on Dictation in Settings > General > Keyboard.','audio-capture':'No microphone was found.','network':'Speech recognition needs an internet connection.','language-not-supported':'This browser cannot recognise that language.'}[e.error];if(m){fatal=true;self.stop();error(m)}};
   r.onend=()=>{if(!live()||fatal)return;const got=(final||interim).trim();if(got)run.parts.push(got);run.alts.push(...(run.pendingAlts||[]));run.pendingAlts=[];
    if(Date.now()-began<400&&++run.fails>4){self.stop();error('The microphone paused. Your words are kept. Tap Speak to continue.');return}
    setTimeout(listen,150)};
   try{r.start();state?.(true)}catch{self.stop();error('The microphone paused. Your words are kept. Tap Speak to continue.')}};
  this.state=state;listen()},
 stop(){if(!this.on)return;this.on=false;try{this.rec?.stop()}catch{}this.state?.(false)}};

/* ---------- tabs ---------- */
document.querySelectorAll('.tabs button').forEach(b=>b.onclick=()=>{ear.stop();window.speechSynthesis?.cancel();clearTimeout(quiet);
 document.querySelectorAll('.tabs button').forEach(x=>x===b?x.setAttribute('aria-current','page'):x.removeAttribute('aria-current'));
 document.querySelectorAll('main>section').forEach(s=>s.hidden=s.id!==b.dataset.tab);if(b.dataset.tab==='notes')loadNotes();if(b.dataset.tab==='talk')paintPick();if(b.dataset.tab==='read')window.paintRead?.();scrollTo(0,0)});

/* On claude.ai the page can ask Claude through the viewer's own plan; elsewhere it needs an API key. */
const PLAN='https://claude.ai/artifact/EyotuYgrqMgGfrQDz8thHm',onClaude=!!window.claude?.use;
let brain=null,linking=onClaude;const live=()=>!!brain||!!store.get('key','');
const linked=onClaude?window.claude.use('sample').catch(()=>null).then(s=>{linking=false;if(s){brain=s;$('keyPart').hidden=true}if(!$('pick').hidden)paintPick();else if(s&&scene&&!ai)offerClaude()}):Promise.resolve();
/* Claude connected after a scripted conversation had already begun */
function offerClaude(){const b=el('button',null,'Claude is ready. Switch to Claude');b.onclick=()=>open(scene);$('log').append(b);toBottom()}

/* ---------- conversation ---------- */
let scene=null,turn=0,ai=false,messages=[],hints=[],hintLevel=0,alts=[],micLang='fr-FR',busy=false,quiet=0,session=0,misses=0;
function paintPick(){const on=live();$('modeLine').textContent=linking&&!on?'Connecting to Claude…':on?(brain?'Live with Claude on your own plan. Say anything; Claude answers and corrects you.':'Live with Claude: answer any way you like.'):'Scripted practice: this follows your class dialogues and is not Claude. It cannot really judge your French.';if(!on&&!linking&&!onClaude){const a=el('a',null,' Talk to real Claude on your plan');a.href=PLAN;$('modeLine').append(a)}
 $('scenes').replaceChildren(...SCENARIOS.map(s=>{const b=el('button','scene');b.append(el('b',null,s.title),el('span',null,s.hi,'hi'));
  if(s.aiOnly&&!on&&!linking){b.append(el('small',null,onClaude?'Claude is not connected. Reload the page':'Only with Claude. See Settings'));b.onclick=()=>document.querySelector('[data-tab=settings]').click()}else b.onclick=()=>open(s);return b}))}
async function open(s){if(linking&&!live()){const id=++session;scene=s;ai=false;$('modeLine').textContent='Connecting to Claude… your conversation will open in a moment.';await Promise.race([linked,new Promise(r=>setTimeout(r,15000))]);if(id!==session||(s.aiOnly&&!live())){if(id===session)$('modeLine').textContent='Claude did not connect. Reload the page and try again.';return}}
 scene=s;turn=0;messages=[];ai=live();session++;busy=false;misses=0;$('pick').hidden=true;$('chat').hidden=false;$('chatTitle').textContent=s.title;$('log').replaceChildren();clearDraft();resetHints([]);
 if(ai)askClaude('[The learner has just arrived. Greet them in character and ask one very easy opening question.]');else{$('log').append(el('p','quiet','Scripted practice, not Claude. It only knows a few answers, so it can miss a good one.'));tutorTurn()}}
$('back').onclick=()=>{session++;ear.stop();window.speechSynthesis?.cancel();clearTimeout(quiet);$('chat').hidden=true;$('pick').hidden=false;paintPick()};
function clearDraft(){$('draft').value='';alts=[]}
function resetHints(h){hints=h;hintLevel=0;$('hintBox').hidden=true;$('hintBox').replaceChildren();$('hint').classList.remove('glow');$('hint').textContent='Hint'}
const status=t=>$('status').textContent=t||'';
function toBottom(){requestAnimationFrame(()=>scrollTo({top:document.body.scrollHeight,behavior:'smooth'}))}
function bubble(who,fr,en,hi){const b=el('div','msg '+who);b.append(el('p','fr',fr,'fr'));
 if(who==='tutor'){const t=el('div','tr');t.hidden=store.get('tr','1')!=='1';t.append(el('p',null,en),el('p',null,hi,'hi'));
  const r=el('div','acts');const mk=(l,f)=>{const x=el('button','link',l);x.onclick=f;r.append(x)};mk('Listen',()=>speak(fr));mk('Slowly',()=>speak(fr,true));mk('Meaning',()=>t.hidden=!t.hidden);b.append(t,r)}
 $('log').append(b);toBottom();return b}
function feedback(title,fr,en,hi,good){const b=el('div','feedback'+(good?' good':''));b.append(el('p',null,title));if(fr){const p=el('p','fr',fr,'fr');b.append(p);const x=el('button','link','Hear it');x.onclick=()=>speak(fr,true);b.append(x)}if(en)b.append(el('p',null,en));if(hi)b.append(el('p',null,hi,'hi'));$('log').append(b);toBottom()}
function armNudge(){clearTimeout(quiet);const s=+store.get('nudge','20');if(!s||hintLevel||!hints.length)return;const id=session;
 quiet=setTimeout(()=>{if(id!==session||busy||$('chat').hidden)return;if($('draft').value.trim()){armNudge();return}$('hint').classList.add('glow');showHint();status('Take your time. Here is a small hint.')},s*1000)}
function tutorSays(fr,en,hi,h){resetHints(h);bubble('tutor',fr,en,hi);const id=session;status('');speak(fr,false,()=>{if(id===session&&!busy){if(!ear.on)status('Your turn. No hurry.');armNudge()}})}
function tutorTurn(){const t=scene.turns[turn];misses=0;
 if(!t){resetHints([]);clearTimeout(quiet);speak('Bravo !');feedback('Bravo ! You finished this conversation.',null,'Try it again without hints, or pick another one.','फिर से बिना हिंट के कोशिश करो, या दूसरी बातचीत चुनो।',true);const b=el('button',null,'Start again');b.onclick=()=>open(scene);$('log').append(b);status('');return}
 tutorSays(t.fr,t.en,t.hi,[{en:t.idea[0],hi:t.idea[1]},{fr:t.start+' …'},{fr:t.full}])}
function showHint(){if(!hints.length){status(busy?'One moment…':'No hint for this one.');return}const h=hints[Math.min(hintLevel,hints.length-1)];hintLevel=Math.min(hintLevel+1,hints.length);
 const box=$('hintBox');box.hidden=false;const p=el('div','hint');const names=['Idea','Start like this','Full answer'];p.append(el('b',null,names[Math.min(hintLevel,3)-1]));
 if(h.fr){p.append(el('span','fr',h.fr,'fr'));const x=el('button','link','Hear it');x.onclick=()=>speak(h.fr,true);p.append(x)}else p.append(el('span',null,h.en),el('span',null,h.hi,'hi'));
 if(box.childElementCount<hintLevel)box.append(p);$('hint').textContent=hintLevel>=hints.length?'No more hints':'Another hint';$('hint').classList.remove('glow');toBottom()}
$('hint').onclick=()=>{clearTimeout(quiet);if(hintLevel<hints.length||!hints.length)showHint()};

function listenChat(lang){if(busy){status('One moment, the tutor is thinking.');return}
 if(ear.on){ear.stop();if(lang===micLang)return}
 clearTimeout(quiet);micLang=lang;const keep=$('draft').value.trim();const oldAlts=alts;
 ear.start(lang==='name'?'en-IN':lang,{text:(t,a)=>{$('draft').value=[keep,t].filter(Boolean).join(' ');alts=[...oldAlts,...a].slice(0,12)},
  state:on=>{$('mic').textContent=on?'Done':'Speak';$('mic').classList.toggle('live',on);status(on?(lang==='fr-FR'?'Listening. Pause and think as long as you need. Tap Done when finished.':lang==='name'?'Say only the name, then tap Done.':lang==='hi-IN'?'हिन्दी में बोलो। Tap Done when finished.':'Say it in English. Tap Done when finished.'):$('draft').value.trim()?(lang==='name'?'Name added. Tap Speak to go on in French, or Send.':'Check your words, then Send. Tap the text to fix it.'):'Your turn. No hurry.');if(!on)armNudge()},
  error:m=>{status(m);armNudge()}})}
$('mic').onclick=()=>{if(ear.on)ear.stop();else listenChat('fr-FR')};
$('name').onclick=()=>listenChat('name');
$('lang').onclick=()=>listenChat('hi-IN');$('langEn').onclick=()=>listenChat('en-IN');
$('draft').oninput=()=>{alts=[]};
$('draft').onkeydown=e=>{if(e.key==='Enter'&&!e.shiftKey&&!e.isComposing){e.preventDefault();$('send').click()}};
$('send').onclick=()=>{const wasLang=micLang;ear.stop();clearTimeout(quiet);const text=$('draft').value.trim();if(busy)return;if(!text){status('Say or type something first, or tap Hint.');armNudge();return}
 const a=alts;const hindi=/[\u0900-\u097f]/.test(text);const foreign=hindi||wasLang==='hi-IN'||wasLang==='en-IN';clearDraft();micLang='fr-FR';const mine=bubble('me',text);if(ai)offerFix(mine,text);
 if(ai){askClaude(text,a,foreign);return}
 if(foreign){const f=M.lookup(text,hindi);if(f.length){feedback('In French you could say:',f[0][0],f[0][2],f[0][3]);if(f[1])feedback('Or:',f[1][0],f[1][2],f[1][3]);status('Now try it in French.')}else{showHint();status('That is not in your class notes, so here is a hint instead.')}armNudge();return}
 guided(text,a)};
/* Take back the last message when the phone misheard it, so Claude forgets the wrong version */
function offerFix(node,text){document.querySelectorAll('.fixit').forEach(x=>x.remove());const before=messages,oldHints=hints;const b=el('button','link fixit','Heard wrong? Fix it');
 b.onclick=()=>{session++;busy=false;$('send').disabled=false;ear.stop();window.speechSynthesis?.cancel();clearTimeout(quiet);messages=before;while(node.nextSibling)node.nextSibling.remove();b.remove();node.remove();resetHints(oldHints);$('draft').value=text;alts=[];micLang='fr-FR';status('Correct the words, or clear them and speak again. Use Say a name for names.');$('draft').focus()};
 node.after(b)}
function guided(text,a){const t=scene.turns[turn];if(!t)return;
 if(/\b(repete[rz]?|repeter|lentement)\b/.test(M.plain(text))&&scene.id!=='directions'){speak(t.fr,true);status('Here it is again, slowly.');return}
 if(/\bcomprends pas\b/.test(M.plain(text))){feedback('No problem. It means:',null,t.en,t.hi);speak(t.fr,true);armNudge();return}
 if(M.understood([text,...a],t.need)){const fx=M.fixes(text);
  if(fx.length)feedback('I understood you. One small fix:',fx[0].fr,fx[0].en,fx[0].hi);
  else if(M.words(text).length<3&&M.words(t.full).length>3)feedback('I understood you. A fuller answer:',t.full,null,null,true);
  else feedback('Très bien ! I understood you.',null,null,null,true);
  turn++;const id=session;busy=true;setTimeout(()=>{if(id!==session)return;busy=false;tutorTurn()},fx.length?2600:1300)}
 else{misses++;const id=session,at=turn,go=()=>{if(id!==session||turn!==at)return;busy=false;turn++;tutorTurn()};
  if(misses>1){feedback('Good effort. Let’s keep going. One way to say it:',t.full,null,null,true);busy=true;setTimeout(go,2600);return}
  feedback('Your answer may be fine, but this script does not know it. One way to say it:',t.full,'Try again, or just go on.','फिर से कोशिश करो, या आगे बढ़ो।');
  const b=el('button',null,'Go on');b.onclick=()=>{if(busy)return;b.remove();clearTimeout(quiet);go()};$('log').append(b);toBottom();armNudge()}}

/* ---------- Claude ---------- */
const TOPICS='greetings, introductions, être/avoir, numbers, countries and prepositions (en/au/aux/à), nationalities, jobs, feminine forms, seasons, weather, clothes, restaurant, -er/-ir/-re verbs, prendre/manger/boire/aller/venir/pouvoir/vouloir/devoir/lire/écrire/dire/faire/découvrir/devenir, possessives, quel, city places, transport, train tickets, directions, futur proche, passé récent, family, ce/cet/cette/ces, the house, telling time, reflexive verbs and daily routine, invitations, body and doctor, negation, colours, emotions, oui/non/si, question forms, tonic pronouns, faire + activities';
const teacher=s=>`You are a warm, patient French conversation partner for a beginner (A1) who speaks Hindi and English. You are playing: ${s.role}. Topic: ${s.title}.

The learner has covered: ${TOPICS}. Keep your French at this level, but the conversation is not limited to these topics: follow whatever the learner wants to talk about, and introduce at most one or two useful new words per reply.

The learner speaks through a phone's speech recogniser, so their text can be broken, misspelled, mixed with English or Hindi, or misheard as a similar-sounding French word. Work out what they most likely meant, using the other guesses when given, and reply to that meaning. Do not treat a likely recogniser error as the learner's mistake, and ignore punctuation, capitals and silent spelling. If you truly cannot tell, ask a simple either/or question.

Names are the least reliable part. The recogniser only knows French words, so Indian names of people, films, food and places come out as unrelated words or Western names (for example, "Shahrukh Khan" was heard as "Sherlock Holmes"). The learner is Indian. When a name or an odd word does not fit, think of Indian names that sound similar and fit the topic, and check in a friendly way, such as "Tu veux dire Shahrukh Khan ?". Never correct the learner for a misheard name.${store.get('names','')?' Names the learner often says: '+store.get('names','')+'.':''}

If they speak a whole message in Hindi or English, they are stuck: put the French for what they wanted to say in better_fr and warmly invite them to say it.

reply_fr: one or two short sentences, ending with one easy question. Correct the learner directly. Whenever their sentence has a real mistake in grammar, word choice, gender or word order, put their whole sentence, fully corrected, in better_fr and explain the most important mistake in one short sentence in why_en and why_hi. If the message was fine, leave those three empty. The learner's gender is unknown, so accept either form. Write Hindi in simple Devanagari.
Hints are for answering your new question: idea in English and Hindi, the first two to four words in French, and one full simple example answer.`;
const S={type:'string'};
const SCHEMA={type:'object',additionalProperties:false,required:['reply_fr','reply_en','reply_hi','better_fr','why_en','why_hi','hint_en','hint_hi','hint_start_fr','hint_full_fr'],properties:{reply_fr:S,reply_en:S,reply_hi:S,better_fr:S,why_en:S,why_hi:S,hint_en:S,hint_hi:S,hint_start_fr:S,hint_full_fr:S}};
async function askPlan(system,msgs,signal){
 const intro=system+'\n\nAnswer only with a JSON object with exactly these string fields: '+SCHEMA.required.join(', ')+'. Use an empty string for a field that does not apply.\n\nThe conversation starts here.\n\n';
 const input=msgs.map((m,i)=>({role:m.role,content:(i?'':intro)+m.content}));
 let j;try{j=await brain.json(input,{cache:false,signal,modelTier:'default'})}
 catch(e){throw Error(e?.code==='not_granted'?'Claude was not allowed on this page. Reload it and choose Allow.':e?.code==='rate_limited'?'You have reached your plan’s usage limit for now. Try again later.':signal.aborted?'That took too long. Tap Send to try again.':'Claude could not answer. Tap Send to try again.')}
 if(!j||typeof j.reply_fr!=='string'||!j.reply_fr)throw Error('The reply was unreadable. Tap Send to try again.');
 for(const k of SCHEMA.required)j[k]=typeof j[k]==='string'?j[k]:'';
 return{content:JSON.stringify(j),j}}
async function callClaude(system,msgs,signal){return brain?askPlan(system,msgs,signal):postClaude(system,msgs,SCHEMA,signal)}
/* one question, one JSON answer, through the plan or the key */
async function askJSON(prompt,schema,outer){const c=new AbortController(),stop=()=>c.abort(),timer=setTimeout(stop,60000);outer?.addEventListener('abort',stop);
 try{if(!brain)return(await postClaude('Answer with the JSON that is asked for.',[{role:'user',content:prompt}],schema,c.signal)).j;
  try{return await brain.json(prompt,{cache:false,signal:c.signal,modelTier:'default'})}catch(e){throw Error(e?.code==='not_granted'?'Claude was not allowed on this page. Reload it and choose Allow.':e?.code==='rate_limited'?'You have reached your plan’s usage limit for now.':'Claude could not answer.')}}
 catch(e){throw Error(e.message.replace(/ ?(Tap Send to try again|Check your internet, then tap Send again|Wait a minute, then tap Send)\.?/,' Try again.'))}finally{clearTimeout(timer)}}
async function postClaude(system,msgs,schema,signal){const model=store.get('model','claude-opus-5-6');
 const body={model,max_tokens:8000,system,messages:msgs,cache_control:{type:'ephemeral'},output_config:{effort:'low',format:{type:'json_schema',schema}}};
 const headers={'content-type':'application/json','x-api-key':store.get('key',''),'anthropic-version':'2026-10-21','anthropic-dangerous-direct-browser-access':'true'};
 if(model.includes('opus')){headers['anthropic-beta']='server-side-fallback-2026-07-01';body.fallbacks='default'}
 let r;try{r=await fetch('https://api.anthropic.com/v1/messages',{method:'POST',headers,body:JSON.stringify(body),signal})}catch(e){throw Error(e.name==='AbortError'?'That took too long. Tap Send to try again.':'No connection. Check your internet, then tap Send again.')}
 const d=await r.json().catch(()=>({}));
 if(!r.ok){const m=d.error?.message||'';throw Error(r.status===401?'Claude did not accept the key. Check it in Settings.':/credit|billing/i.test(m)?'Your Claude API account has no credit left.':r.status===429?'Too many requests. Wait a minute, then tap Send.':r.status>=500?'Claude is busy. Tap Send to try again.':'Claude returned an error: '+m)}
 if(d.stop_reason!=='end_turn')throw Error('Claude could not finish that reply. Tap Send to try again.');
 let j;try{j=JSON.parse(d.content.filter(b=>b.type==='text').map(b=>b.text).join(''))}catch{throw Error('The reply was unreadable. Tap Send to try again.')}
 return{content:d.content,j}}
async function askClaude(text,a=[],foreign=false){const id=session;busy=true;resetHints([]);status('Thinking…');$('send').disabled=true;
 const opening=!messages.length;const guesses=[...new Set(a)].filter(x=>x&&x!==text).slice(0,6);
 const content=text+(guesses.length?'\n\n[Other speech recogniser guesses: '+guesses.join(' / ')+']':'')+(foreign?'\n\n[The learner chose to speak Hindi or English because they are stuck.]':'');
 const next=[...messages,{role:'user',content}];const c=new AbortController();const timer=setTimeout(()=>c.abort(),60000);
 try{const{content:reply,j}=await callClaude(teacher(scene),next,c.signal);if(id!==session)return;messages=[...next,{role:'assistant',content:reply}];
  if(j.better_fr)feedback(foreign?'In French you could say:':'I understood you. More natural:',j.better_fr,j.why_en,j.why_hi);
  busy=false;tutorSays(j.reply_fr,j.reply_en,j.reply_hi,[{en:j.hint_en,hi:j.hint_hi},{fr:j.hint_start_fr},{fr:j.hint_full_fr}])}
 catch(e){if(id!==session)return;busy=false;status(e.message);if(opening){const b=el('button',null,'Try again');b.onclick=()=>open(scene);$('log').replaceChildren(b)}else{document.querySelector('.fixit')?.remove();$('log').lastElementChild?.remove();$('draft').value=text;alts=a;if(foreign)micLang='en-IN'}}
 finally{clearTimeout(timer);if(id===session){busy=false}$('send').disabled=false}}

/* ---------- pronunciation ---------- */
let deck=0,card=0,weak=[];try{weak=JSON.parse(store.get('weak','[]'))}catch{}
const cards=()=>deck<0?weak:DECKS[deck].cards;
function fillDecks(){const s=$('deck');s.replaceChildren();const o=el('option',null,`Words to try again (${weak.length})`);o.value=-1;o.disabled=!weak.length;s.append(o);let g,last;DECKS.forEach((d,i)=>{if(d.day!==last){g=el('optgroup');g.label=d.day;s.append(g);last=d.day}const o=el('option',null,d.title);o.value=i;g.append(o)});s.value=deck}
const spoken=c=>c[0].replace(/\.\.\./g,'').replace(/\s+/g,' ').trim();
function paintCard(){ear.stop();const cs=cards();if(!cs.length){deck=0;card=0;fillDecks();return paintCard()}card=(card+cs.length)%cs.length;const c=cs[card];$('cCount').textContent=`${card+1} of ${cs.length}`;$('cFr').textContent=c[0];$('cSay').textContent=c[1];$('cEn').textContent=c[2];$('cHi').textContent=c[3];$('cResult').replaceChildren();$('cBack').hidden=true}
$('deck').onchange=e=>{deck=+e.target.value;card=0;paintCard()};
$('cPlay').onclick=()=>speak(spoken(cards()[card]));$('cSlow').onclick=()=>speak(spoken(cards()[card]),true);
$('cNext').onclick=()=>{card++;paintCard()};$('cPrev').onclick=()=>{card--;paintCard()};
const TIPS=[[/oi/i,'oi sounds like “wa”: moi = म्वा.'],[/ou/i,'ou sounds like ऊ.'],[/u(?![aeiou])/i,'For u, say ई and then round your lips without moving your tongue.'],[/gn/i,'gn sounds like न्य.'],[/(on|om)(?![aeiouynm])/i,'on is nasal, like ओं. Do not say the n.'],[/(an|en|am|em)(?![aeiouynm])/i,'an / en is nasal, like आँ. Do not say the n.'],[/(in|ain|un)(?![aeiouynm])/i,'in / ain is nasal, like ऐं.'],[/eu|œ/i,'eu: say ए with rounded lips.'],[/r/i,'The French r comes from the throat, close to a soft ग़.'],[/é/i,'é is a short, closed ए.']];
let heard='',heardAlts=[];
$('cMic').onclick=()=>{if(ear.on){ear.stop();return}heard='';heardAlts=[];const c=cards()[card];
 ear.start('fr-FR',{text:(t,a)=>{heard=t;heardAlts=a;$('cResult').textContent='I hear: '+t},
 state:on=>{$('cMic').textContent=on?'Done':'Say it';$('cMic').classList.toggle('live',on);if(on)$('cResult').textContent='Listening. Tap Done when finished.';else if(c===cards()[card])grade(c)},error:m=>{$('cResult').textContent=m}})};
function grade(c){const box=$('cResult');if(!heard){box.textContent='I didn’t hear anything. Tap Say it and try again.';return}
 const target=spoken(c),best=[heard,...heardAlts].map(h=>M.score(target,h)).sort((a,b)=>b.pct-a.pct)[0];
 const line=el('p','scored');best.words.forEach((w,i)=>line.append(el('span',best.ok[i]?'ok':'miss',w),' '));
 const msg=best.pct>=90?'Très bien ! Clearly understood.':best.pct>=60?'Nearly. Practise the underlined words.':'Not yet. Listen slowly and try again.';
 box.replaceChildren(el('p','big',msg),line,el('p','quiet','The phone heard: '+heard));
 if(best.pct<90){const missed=best.words.filter((_,i)=>!best.ok[i]);const raw=target.split(/[\s'’-]+/).filter(w=>missed.includes(M.plain(w))).join(' ')||target;const tip=TIPS.find(t=>t[0].test(raw));if(tip)box.append(el('p','tip',tip[1]));if(!weak.some(w=>w[0]===c[0]))weak.push(c)}
 else if(deck>=0)weak=weak.filter(w=>w[0]!==c[0]);store.set('weak',JSON.stringify(weak));const o=$('deck').options[0];o.textContent=`Words to try again (${weak.length})`;o.disabled=!weak.length}
let recorder=null;
function recorderFor(recId,backId,note){let clip=null;
 $(recId).onclick=async()=>{if(recorder){recorder.stop();return}ear.stop();window.speechSynthesis?.cancel();if(!navigator.mediaDevices||!window.MediaRecorder){note('Recording is not available in this browser.');return}
  try{const st=await navigator.mediaDevices.getUserMedia({audio:true});const bits=[];recorder=new MediaRecorder(st);const type=recorder.mimeType;recorder.ondataavailable=e=>bits.push(e.data);
  recorder.onstop=()=>{st.getTracks().forEach(t=>t.stop());if(clip)URL.revokeObjectURL(clip);clip=URL.createObjectURL(new Blob(bits,{type}));recorder=null;$(recId).textContent='Record my voice';$(backId).hidden=false;note('Compare: tap Listen, then Hear myself.')};recorder.start();$(recId).textContent='Stop recording';note('Recording. This stays on your phone.')}
  catch{recorder=null;note('The microphone is blocked. Allow it for this site, then try again.')}};
 $(backId).onclick=()=>{window.speechSynthesis?.cancel();new Audio(clip).play().catch(()=>note('Your recording could not be played.'))}}
recorderFor('cRec','cBack',t=>$('cResult').textContent=t);

/* ---------- notes ---------- */
let loaded=false;
async function loadNotes(){if(loaded)return;loaded=true;try{const r=await fetch('notes.html');if(!r.ok)throw 0;$('notesBody').innerHTML=await r.text()}catch{loaded=false;$('notesBody').textContent='The notes did not load. Check your connection and open this tab again.'}}
$('notesBody').onclick=e=>{const t=e.target.closest('td[lang=fr],.verb li');if(t)speak(t.textContent)};
$('find').oninput=e=>{const q=e.target.value.trim().toLowerCase(),n=s=>s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'');const qq=n(q);$('notesBody').classList.toggle('finding',!!q);
 $('notesBody').querySelectorAll('tbody tr,.verb').forEach(r=>r.classList.toggle('hit',!!q&&n(r.textContent).includes(qq)));
 $('notesBody').querySelectorAll('table').forEach(t=>t.classList.toggle('has',!!t.querySelector('.hit')))};

/* ---------- settings ---------- */
$('names').value=store.get('names','');$('names').oninput=e=>store.set('names',e.target.value.replace(/\s+/g,' ').trim().slice(0,600));
$('rate').value=store.get('rate','0.8');const showRate=()=>$('rateOut').textContent=Math.round($('rate').value*100)+'%';showRate();
$('rate').oninput=()=>{showRate();store.set('rate',$('rate').value)};$('rate').onchange=()=>speak('Bonjour, je parle à cette vitesse.');
$('nudge').value=store.get('nudge','20');$('nudge').onchange=e=>store.set('nudge',e.target.value);
$('showTr').checked=store.get('tr','1')==='1';$('showTr').onchange=e=>store.set('tr',e.target.checked?'1':'0');
$('model').value=store.get('model','claude-opus-5-6');$('model').onchange=e=>store.set('model',e.target.value);
const keyState=()=>$('keyMsg').textContent=store.get('key','')?'A key is saved on this device. Conversations are live.':'No key saved. Conversations are guided.';keyState();
$('saveKey').onclick=()=>{const k=$('key').value.trim();if(!/^sk-ant-/.test(k)){$('keyMsg').textContent='That does not look like a Claude API key. It starts with sk-ant-.';return}if(!store.set('key',k)){$('keyMsg').textContent='This browser is not allowing storage. Turn off private browsing and try again.';return}$('key').value='';keyState()};
$('dropKey').onclick=()=>{store.del('key');$('key').value='';keyState()};
$('copyPrompt').onclick=async()=>{const t=`Be my patient French conversation partner. I am a beginner (A1) and I speak Hindi and English. I have covered: ${TOPICS}. Speak slowly, one or two short sentences, ending with one easy question. My French will be broken: work out what I mean, answer it, and correct only one thing at a time. Wait while I think. If I am stuck, first give me the idea in English or Hindi, then the first words in French, then the full answer. Start by greeting me and letting me choose a topic.`;
 try{await navigator.clipboard.writeText(t);$('copyMsg').textContent='Copied.'}catch{$('copyMsg').textContent='Copying was blocked by the browser.'}};
fillDecks();paintCard();paintPick();
