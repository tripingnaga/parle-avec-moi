/* Forgiving French matching: works on how words sound, so broken or misheard words still count. */
(function(root){
const U=['zero','un','deux','trois','quatre','cinq','six','sept','huit','neuf','dix','onze','douze','treize','quatorze','quinze','seize','dix sept','dix huit','dix neuf'],
T={20:'vingt',30:'trente',40:'quarante',50:'cinquante',60:'soixante',80:'quatre vingt'};
function num(n){if(n<20)return U[n];
 if(n<100){let b=n<70?Math.floor(n/10)*10:n<80?60:80,r=n-b;return T[b]+(r?(((r===1||r===11)&&b!==80)?' et ':' ')+U[r]:'')}
 if(n<1000){let h=Math.floor(n/100),r=n%100;return (h>1?U[h]+' ':'')+'cent'+(r?' '+num(r):'')}
 if(n<10000){let m=Math.floor(n/1000),r=n%1000;return (m>1?U[m]+' ':'')+'mille'+(r?' '+num(r):'')}return String(n)}
const plain=s=>s.toLowerCase().replace(/œ/g,'oe').replace(/(\d+)\s*h(?![a-zà-ÿ])\s*(\d+)?/g,(_,a,b)=>a+' heures '+(b||'')).replace(/\d+/g,d=>num(+d))
 .normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[’'\-]/g,' ').replace(/[^a-z\s]/g,' ').replace(/\s+/g,' ').trim();
const words=s=>plain(s).split(' ').filter(Boolean);
function phon(raw){let w=plain(raw).replace(/ /g,'');
 if(w.length<3)return w.replace(/^est$/,'e');
 w=w.replace(/ille/g,'iy').replace(/eaux?|aux?/g,'o').replace(/ph/g,'f').replace(/ch/g,'S').replace(/qu/g,'k').replace(/gn/g,'N').replace(/h/g,'')
 .replace(/oi/g,'W').replace(/ou/g,'V').replace(/(er|ez|et|est|ai[st]?|aient)$/,'E').replace(/ai|ei/g,'E')
 .replace(/c(?=[eiy])/g,'s').replace(/c/g,'k').replace(/y/g,'i').replace(/(.)\1+/g,'$1')
 .replace(/(en|an|em|am)(?=[^aeiouVWn]|$)/g,'A').replace(/(in|ain|im|un)(?=[^aeiouVW]|$)/g,'I').replace(/on(?=[^aeiouVW]|$)/g,'O');
 return w.replace(/[estxdpz]+$/,'')||w}
function lev(a,b){let p=[...Array(b.length+1).keys()];for(let i=1;i<=a.length;i++){let q=[i];for(let j=1;j<=b.length;j++)q[j]=Math.min(p[j]+1,q[j-1]+1,p[j-1]+(a[i-1]!==b[j-1]));p=q}return p[b.length]}
const LITTLE=new Set(['je','le','de','ce','se','me','te','ne','que','les','des','ces','ses','mes','tes']);
const exact=(a,b)=>plain(a)===plain(b)||phon(a)===phon(b);
const near=(a,b)=>1-lev(a,b)/Math.max(a.length,b.length,1);
function same(a,b){a=plain(a);b=plain(b);if(a===b)return true;const x=phon(a),y=phon(b);if(x===y||(!LITTLE.has(a)&&!LITTLE.has(b)&&x.toLowerCase()===y.toLowerCase()&&x.length<4))return true;
 return Math.min(a.length,b.length)>=4&&Math.max(near(a,b),near(x,y))>=.75}
const NUM=new Set([...U.join(' ').split(' '),...Object.values(T).join(' ').split(' '),'cent','mille','une','midi','minuit']);
/* true when every needed idea is present in any of the recogniser's guesses */
function understood(texts,need){const ws=texts.flatMap(words);
 return need.every(g=>g.some(k=>k==='#'?ws.some(w=>NUM.has(w)):k==='ans'||k==='an'?ws.includes(k):ws.some(w=>same(w,k))))}
/* word by word alignment of target against what was heard */
function score(target,heard){const t=words(target),h=words(heard),n=t.length,m=h.length,d=Array.from({length:n+1},()=>Array(m+1).fill(0));
 for(let i=n-1;i>=0;i--)for(let j=m-1;j>=0;j--)d[i][j]=exact(t[i],h[j])?1+d[i+1][j+1]:Math.max(d[i+1][j],d[i][j+1]);
 const ok=[],got=[];let gt=[],gh=[];const pair=()=>{gt.forEach((x,k)=>got[x]=k===gt.length-1?gh.slice(k).join(' '):gh[k]||'');gt=[];gh=[]};
 for(let i=0,j=0;i<n||j<m;){if(i<n&&j<m&&exact(t[i],h[j])&&d[i][j]===1+d[i+1][j+1]){pair();ok[i]=true;i++;j++}else if(j<m&&(i>=n||d[i][j+1]>=d[i+1][j]))gh.push(h[j++]);else{ok[i]=false;gt.push(i);i++}}pair();
 return{words:t,ok,got,pct:n?Math.round(100*ok.filter(Boolean).length/n):0}}
const FIX=[[/\bje appelle\b|^(j appelle)\b/,"Je m'appelle …","Your name needs m': je m'appelle.","नाम बताने के लिए m' ज़रूरी है: je m'appelle."],
[/\bje suis (?:\w+ ){1,4}ans\b/,"J'ai … ans","Age uses avoir: j'ai … ans.","उम्र के लिए avoir: j'ai … ans."],
[/\bje suis (?:un|une) (?:etudiant|professeur|ingenieur|medecin|avocat|journaliste)/,"Je suis étudiant(e)","No un / une before a job.","पेशे से पहले un / une नहीं लगता।"],
[/\bje (?:aime|adore|habite|ai|ecris)\b/,"J'aime, j'habite, j'ai","Before a vowel, je becomes j'.","स्वर से पहले je का j' हो जाता है।"],
[/\bje suis (?:faim|peur|soif|mal)\b/,"J'ai faim, j'ai peur, j'ai mal","These use avoir: j'ai …","इनमें avoir लगता है: j'ai …"],
[/\ba le\b/,"au","à + le becomes au.","à + le = au"],[/\bde le\b/,"du","de + le becomes du.","de + le = du"],
[/\bvous disez\b/,"vous dites","Irregular: vous dites.","अनियमित: vous dites."],
[/\bma ecole\b/,"mon école","Before a vowel use mon, even for feminine words.","स्वर से पहले mon लगता है।"],
[/\bla rhume\b/,"un rhume","Rhume is masculine: un rhume.","rhume पुल्लिंग है: un rhume."]];
const fixes=s=>{const p=plain(s);return FIX.filter(f=>f[0].test(p)).map(f=>({fr:f[1],en:f[2],hi:f[3]}))};
function lookup(q,hindi){const clean=s=>s.toLowerCase().replace(/[^\p{L}\p{M}\p{N}\s]/gu,' ').split(/\s+/).filter(w=>w&&!STOP.has(w));
 const qs=clean(q);if(!qs.length)return[];const all=root.DECKS.flatMap(d=>d.cards);
 return all.map(c=>{const ws=clean(hindi?c[3]:c[2]);const hit=qs.filter(x=>ws.some(w=>w===x||(x.length>3&&near(x,w)>=.75))).length;return[c,hit?hit/qs.length+hit/(ws.length||1):0]}).filter(x=>x[1]>=.6).sort((a,b)=>b[1]-a[1]).slice(0,3).map(x=>x[0])}
const STOP=new Set('i a an the to is am are my do you it of in for please want would like how say मैं मुझे है हैं हूँ का की के को में से और एक'.split(' '));
root.M={num,plain,words,phon,same,understood,score,fixes,lookup};
})(typeof window!=='undefined'?window:globalThis);
