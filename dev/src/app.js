var CFG=<?!= cfg ?>;
var JOBS=[],J=null,S=null,PH={},saveT=null,saving=false,dirty=false,flt='open',TAB='q';
var LEFT=[
 ['INTERIOR / EXTERIOR',[['hl','Headlights, brake and turn lights'],['bl','Back-up lights'],['ww','Wiper blades and washer'],['wc','Windshield condition'],['mg','Mirrors and glass'],['hn','Horn'],['fc','Fuel cap'],['cf','Cabin air filter'],['dw','Dash warning lights']]],
 ['UNDER VEHICLE',[['sh','Shocks and struts'],['st','Steering and suspension'],['ex','Exhaust'],['ol','Oil leaks'],['bh','Brake hoses and lines'],['cv','CV boots / axles'],['tl','Transmission and drivetrain leaks']]],
 ['UNDER HOOD',[['fl','Fluid levels'],['af','Engine air filter'],['db','Drive belts'],['ch','Hoses'],['rc','Radiator and condenser'],['cr','Coolant reservoir'],['bf','Brake fluid']]]
];
var CORN=[['LF','LEFT FRONT'],['RF','RIGHT FRONT'],['LR','LEFT REAR'],['RR','RIGHT REAR']];
function $(i){return document.getElementById(i)}
function el(t,c,x){var e=document.createElement(t);if(c)e.className=c;if(x!=null)e.textContent=x;return e}
function gs(fn,args){return new Promise(function(res,rej){var r=google.script.run.withSuccessHandler(res).withFailureHandler(function(e){rej(e)});r[fn].apply(r,args||[])})}
function errText(e){return (e&&e.message)?String(e.message).replace(/^Error:\s*/,''):'Something went wrong. Try again.'}
function keyOf(t){var m=String(t||'').match(/(\d+)\/(\d+)\/(\d{4})[ ,]+(\d+):(\d+):(\d+)/);if(!m)return '';var p=function(x){return ('0'+x).slice(-2)};return m[3]+p(m[1])+p(m[2])+p(m[4])+m[5]+m[6]}
function last10(p){return String(p||'').replace(/\D/g,'').slice(-10)}
function first(n){return String(n||'').trim().split(/\s+/)[0]||'there'}
function fmtPh(p){var d=last10(p);return d.length===10?d.slice(0,3)+'-'+d.slice(3,6)+'-'+d.slice(6):String(p||'')}
function sms(phone,body){return 'sms:+1'+last10(phone)+'?&body='+encodeURIComponent(body)}
function money(x){if(x===''||x==null||isNaN(Number(x)))return '';var n=Number(x);return (n<0?'-':'')+'$'+Math.abs(n).toFixed(n%1?2:0)}
function tcase(s){s=String(s||'').trim();return s&&s===s.toLowerCase()?s.replace(/\b([a-z])/g,function(m){return m.toUpperCase()}):s}
function ymm(j){return [j.year,tcase(j.make),tcase(j.model)].filter(Boolean).join(' ')}
/* ---------- inspection builders ---------- */
function stBtns(k,mini){var w=el('div','st'+(mini?' mini':''));
  [['g','Okay'],['y','May need future attention'],['r','Requires immediate attention']].forEach(function(o){var b=el('button');b.type='button';b.className='b'+o[0];b.dataset.k=k;b.dataset.s=o[0];b.setAttribute('aria-label',o[1]);w.appendChild(b)});return w}
function sec(t,k){var s=el('div','sec',t);if(k){var b=el('button','mk noprint','All OK');b.type='button';b.dataset.all=k;s.appendChild(b)}return s}
function row(k,label){var r=el('div','row');r.appendChild(el('div','lbl',label));r.appendChild(stBtns('s.'+k));return r}
function inp(k,cls,ph,mode){var i=el('input','fld '+(cls||'sm'));i.dataset.k=k;if(ph)i.setAttribute('aria-label',ph);if(mode)i.inputMode=mode;i.autocomplete='off';return i}
function flag(k,label,cls){var b=el('button','flag'+(cls?' '+cls:''));b.type='button';b.dataset.f=k;b.appendChild(el('i'));b.appendChild(document.createTextNode(label));return b}
function cornerSvg(c){var P={LF:[3,12],RF:[31,12],LR:[3,44],RR:[31,44]};var w='';for(var k in P){w+='<rect x="'+P[k][0]+'" y="'+P[k][1]+'" width="8" height="16" rx="2" fill="'+(k===c?'#CE460B':'#bdbdbd')+'" stroke="#222" stroke-width="1"/>'}return '<svg viewBox="0 0 42 72" width="26" height="44" role="img" aria-label="'+c+' tire highlighted"><path d="M13 6 Q21 1 29 6 L30 62 Q21 70 12 62 Z" fill="#fff" stroke="#222" stroke-width="1.5"/>'+w+'<path d="M21 -1 L17 5 L25 5 Z" fill="#222"/></svg>'}
function build(){
  var L=$('colL'),R=$('colR');
  LEFT.forEach(function(g,gi){var d=el('div','blk');d.appendChild(sec(g[0],'L'+gi));g[1].forEach(function(it){d.appendChild(row(it[0],it[1]))});L.appendChild(d)});
  var b=el('div','blk');b.appendChild(sec('BATTERY'));b.appendChild(row('bt','Battery terminals and cables'));b.appendChild(row('bc','Battery condition'));
  var t=el('div','test');[['bat.spec','Cold cranking amps (spec)'],['bat.act','Cold cranking amps (tested)']].forEach(function(x){var c=el('label','tc');c.appendChild(el('span','',x[1]));c.appendChild(inp(x[0],'sm',x[1],'numeric'));t.appendChild(c)});b.appendChild(t);R.appendChild(b);
  b=el('div','blk');b.appendChild(sec('BRAKES AND TIRES','BT'));
  var g=el('div','grid4');
  CORN.forEach(function(c){
    var q=el('div','corner');var ch=el('div','ct');ch.appendChild(el('span','',c[1]));var ic=el('span','ico');ic.innerHTML=cornerSvg(c[0]);ch.appendChild(ic);q.appendChild(ch);
    function line(label,node){var r=el('div','cr');r.appendChild(el('span','lab',label));r.appendChild(node);q.appendChild(r)}
    line('Pad thickness (mm)',inp(c[0]+'.lin','sm','Brake pad mm '+c[1],'decimal'));
    line('Brake',stBtns('s.'+c[0]+'b',true));
    line('Tread depth (/32)',inp(c[0]+'.tr','sm','Tire tread 32nds '+c[1],'numeric'));
    line('Tire',stBtns('s.'+c[0]+'t',true));
    line('Recommended PSI',inp(c[0]+'.psi','sm','Manufacturer recommended PSI '+c[1],'numeric'));
    line('Tire wear pattern',stBtns('s.'+c[0]+'w',true));
    g.appendChild(q)});
  b.appendChild(g);
  var f=el('div','flagrow');[['fl.align','Alignment check recommended'],['fl.bal','Wheel balance recommended'],['fl.brk','Brake inspection not performed']].forEach(function(x){f.appendChild(flag(x[0],x[1]))});b.appendChild(f);R.appendChild(b);
  b=el('div','blk');b.appendChild(sec('INCLUDED WITH EVERY VISIT'));f=el('div','flagrow');f.style.background='#fff';
  f.appendChild(flag('fl.fluid','Fluid top-off completed','gr'));f.appendChild(flag('fl.fill','Tire fill-up completed','gr'));b.appendChild(f);R.appendChild(b);
  b=el('div','blk');b.id='recBlk';b.hidden=true;b.appendChild(sec('RECOMMENDED WORK'));var rl=el('div','recl');rl.id='recPaper';b.appendChild(rl);R.appendChild(b);
  b=el('div','blk');b.appendChild(sec('COMMENTS AND RECOMMENDATIONS'));
  var n=el('div','notes');var ta=el('textarea');ta.dataset.k='notes';ta.setAttribute('aria-label','Comments and recommendations');n.appendChild(ta);b.appendChild(n);
  b.appendChild(el('div','fine','Any work beyond what was agreed needs your approval before we start. Nothing here is billed until you approve it.'));R.appendChild(b)}
function newIns(j){var v={'h.cust':j.name,'h.ymm':ymm(j),'h.vin':j.vin.toUpperCase().replace(/[^A-Z0-9]/g,'').slice(0,17),'h.date':new Date().toISOString().slice(0,10)};return {v:v,photos:[],recs:[]}}
function paint(){
  document.querySelectorAll('#paper [data-k]').forEach(function(e){var k=e.dataset.k;
    if(e.tagName==='BUTTON')e.classList.toggle('on',S.v[k]===e.dataset.s);else{var v=S.v[k]||'';if(e.value!==v)e.value=v}});
  document.querySelectorAll('#paper [data-f]').forEach(function(e){e.classList.toggle('on',S.v[e.dataset.f]==='1')});
  var c=insCounts();
  $('sum').innerHTML='Totals:<b class="sg">'+c.g+'</b>okay<b class="sy">'+c.y+'</b>future<b class="sr">'+c.r+'</b>immediate';
  $('jobNo').textContent=J&&J.jobNo?'JOB # '+J.jobNo:'';
  photosPaint();irPaint();missPaint();insSendDraw()}
function insCounts(){var c={g:0,y:0,r:0};for(var k in S.v){if(k.indexOf('s.')===0&&c[S.v[k]]!=null)c[S.v[k]]++}return c}
function summary(){var c=insCounts();return 'Done '+(S.v['h.date']||'')+' - '+c.r+' urgent, '+c.y+' watch, '+c.g+' ok'}
function say(m){$('state').textContent=m||''}
function touch(){dirty=true;clearTimeout(saveT);saveT=setTimeout(flush,1500);say('Saving...')}
async function flush(){
  if(!J||!S)return;if(saving){dirty=true;return}
  saving=true;var ts=J.ts;
  try{do{dirty=false;await gs('saveInspection',[ts,JSON.stringify({v:S.v,photos:S.photos,recs:S.recs||[],rep:S.rep||''})])}while(dirty);say('Saved')}
  catch(e){say('Could not save: '+errText(e))}
  saving=false}
$('paper').addEventListener('input',function(e){var k=e.target.dataset&&e.target.dataset.k;if(!k)return;var v=e.target.value;if(k==='h.vin')v=v.toUpperCase();S.v[k]=v;touch()});
$('paper').addEventListener('click',function(e){
  var b=e.target.closest('button');if(!b)return;
  if(b.dataset.s){var k=b.dataset.k;if(S.v[k]===b.dataset.s)delete S.v[k];else S.v[k]=b.dataset.s;paint();touch();if(S.v[k]==='r')recSheet(k,areaLabel(k));return}
  if(b.dataset.f){var f=b.dataset.f;if(S.v[f]==='1')delete S.v[f];else S.v[f]='1';paint();touch();return}
  if(b.dataset.all){var blk=b.closest('.blk');blk.querySelectorAll('.st button.bg').forEach(function(x){if(!S.v[x.dataset.k])S.v[x.dataset.k]='g'});paint();touch();return}
  if(b.dataset.px!=null){S.photos.splice(+b.dataset.px,1);paint();touch()}});
/* photos */
function photosPaint(){
  var p=$('photos');p.innerHTML='';
  var used={};irList().forEach(function(r){irPhotos(r.n).forEach(function(ph){used[ph.id]=1})});
  S.photos.forEach(function(ph,i){var d=el('div','ph'+(used[ph.id]?' inrec':''));var im=document.createElement('img');im.alt=ph.cap||'Inspection photo '+(i+1);
    if(PH[ph.id])im.src=PH[ph.id];else if(!PH['_'+ph.id]){PH['_'+ph.id]=1;gs('getPhoto',[ph.id]).then(function(u){PH[ph.id]=u;photosPaint();irPaint()}).catch(function(){})}
    d.appendChild(im);var c=el('input');c.value=ph.cap||'';c.placeholder='Caption';c.setAttribute('aria-label','Photo caption');c.dataset.pi=i;d.appendChild(c);
    var x=el('button','x noprint','×');x.type='button';x.dataset.px=i;x.setAttribute('aria-label','Remove photo');d.appendChild(x);p.appendChild(d)});
  $('pg2').classList.toggle('empty',!S.photos.length);phBar()}
function irMarks(){var used={};irList().forEach(function(r){irPhotos(r.n).forEach(function(ph){used[ph.id]=1})});var els=document.querySelectorAll('#photos .ph');S.photos.forEach(function(ph,i){if(els[i])els[i].classList.toggle('inrec',!!used[ph.id])})}
$('photos').addEventListener('input',function(e){var i=e.target.dataset.pi;if(i!=null){S.photos[+i].cap=e.target.value;irPaint();touch()}});
$('photos').addEventListener('change',function(e){if(e.target.dataset.pi!=null){irDraw();photosPaint()}});
function shrink(file,mx){return new Promise(function(res,rej){var im=new Image(),u=URL.createObjectURL(file);
  im.onload=function(){var m=mx||1000,s=Math.min(1,m/Math.max(im.width,im.height)),c=document.createElement('canvas');c.width=Math.round(im.width*s);c.height=Math.round(im.height*s);c.getContext('2d').drawImage(im,0,0,c.width,c.height);URL.revokeObjectURL(u);res(c.toDataURL('image/jpeg',.8))};
  im.onerror=function(){rej(new Error('x'))};im.src=u})}
/* Take photo opens the camera straight from the app (capture), so the picture goes into the report and Drive, not the camera roll. */
var PHQ=0;
function phSay(m){$('phNote').textContent=m||'';$('phMsg').textContent=m||''}
async function upPhotos(fs){fs=[].slice.call(fs||[]);if(!fs.length||!J||!S)return;var bad=0,job=J.ts;PHQ+=fs.length;
  for(var k=0;k<fs.length;k++){phSay('Saving photo... '+(PHQ>1?PHQ+' left':''));
    try{var d=await shrink(fs[k]);var id=await gs('savePhoto',[d.split(',')[1],'photo-'+(J.jobNo||'job')+'-'+Date.now()+'.jpg']);PH[id]=d;
      if(J&&J.ts===job){S.photos.push({id:id,cap:''});paint();touch()}}catch(e){bad++}
    PHQ--}
  phSay(bad?bad+' photo'+(bad>1?'s':'')+' did not save. Try again.':(PHQ?'':'Photo saved. Add what it shows below.'));if(!bad&&!PHQ)setTimeout(function(){if(!PHQ&&/^Photo saved/.test($('phMsg').textContent))phSay('')},4000)}
document.addEventListener('change',function(e){var t=e.target;if(t&&t.classList&&t.classList.contains('phIn')){var fs=[].slice.call(t.files||[]);t.value='';upPhotos(fs)}});
function phBar(){var n=S&&S.photos?S.photos.length:0;$('phCount').textContent=n?n+' photo'+(n>1?'s':'')+' in the report':'';
  var last=n?S.photos[n-1]:null;$('phLast').hidden=!last;if(!last)return;var src=PH[last.id];if(src&&$('phLastImg').src!==src)$('phLastImg').src=src;
  var c=$('phLastCap');if(c.dataset.id!==last.id||document.activeElement!==c){c.value=last.cap||'';c.dataset.id=last.id}}
$('phLastCap').addEventListener('input',function(){var n=S.photos.length;if(!n)return;S.photos[n-1].cap=this.value;var pi=document.querySelector('#photos input[data-pi="'+(n-1)+'"]');if(pi)pi.value=this.value;irPaint();touch()});
$('phLastCap').addEventListener('change',function(){irDraw();photosPaint()});
$('phCount').addEventListener('click',function(e){e.preventDefault();$('pg2').scrollIntoView({behavior:'smooth',block:'start'})});
/* PDF -> Drive */
/* Phone-shaped PDF: one narrow page per sheet page, so the report fills an iPhone screen at normal size */
var PDFW=430;
async function makePdf(){
  var pdf=null;
  var pages=[].slice.call(document.querySelectorAll('#paper .pg')).filter(function(p){return !p.classList.contains('empty')&&!(p.id==='pg2'&&p.querySelectorAll('.ph').length&&!p.querySelectorAll('.ph:not(.inrec)').length)});
  for(var i=0;i<pages.length;i++){
    var cv=await window.html2canvas(pages[i],{scale:2.5,useCORS:true,backgroundColor:'#ffffff',windowWidth:PDFW,
      onclone:function(doc){
        doc.getElementById('paper').classList.add('print','mprint');
        [].forEach.call(doc.querySelectorAll('.ph.inrec'),function(n){n.remove()});
        doc.querySelectorAll('input.fld,.corner input,.test input').forEach(function(n){var s=doc.createElement('span');s.className='val';s.textContent=n.value;n.parentNode.replaceChild(s,n)});
        doc.querySelectorAll('.ph input').forEach(function(n){var s=doc.createElement('div');s.className='val';s.textContent=n.value;n.parentNode.replaceChild(s,n)});
        var ta=doc.querySelector('.notes textarea');if(ta){var d=doc.createElement('div');d.className='nval';d.textContent=ta.value;ta.parentNode.replaceChild(d,ta)}}});
    var w=PDFW,h=Math.round(cv.height*PDFW/cv.width),o=h>=w?'p':'l';
    if(!pdf)pdf=new window.jspdf.jsPDF({unit:'pt',format:[w,h],orientation:o});else pdf.addPage([w,h],o);
    pdf.addImage(cv.toDataURL('image/jpeg',.85),'JPEG',0,0,w,h)}
  var nm=(S.v['h.cust']||'Customer').replace(/[^A-Za-z0-9 ]/g,'').trim()||'Customer';
  return {name:'Inspection - '+(J.jobNo?J.jobNo+' - ':'')+nm+' - '+(S.v['h.date']||new Date().toISOString().slice(0,10))+'.pdf',b64:pdf.output('datauristring').split(',')[1]}}
$('bLink').addEventListener('click',async function(){
  if(!window.html2canvas||!window.jspdf){say('PDF tools did not load. Check your connection.');return}
  var btn=this;btn.disabled=true;say('Building PDF...');
  try{clearTimeout(saveT);await flush();var f=await makePdf();say('Uploading to Drive...');
    var url=await gs('uploadReport',[J.row,J.ts,f.b64,f.name,summary()]);
    J.report=url;J.insp=summary();S.rep=repSig();touch();say('Report made and saved on this customer\'s row.');renderInsp();renderNext()}
  catch(e){say('Could not finish: '+errText(e))}
  btn.disabled=false;insSendDraw()});
/* ---------- one way to send the inspection: only when every item is marked and the report matches ---------- */
var SHOWMISS=false;
function insKeys(){var o={};document.querySelectorAll('#paper .st button[data-k]').forEach(function(b){o[b.dataset.k]=1});return Object.keys(o)}
function insMissing(){if(!S)return [];return insKeys().filter(function(k){return !S.v[k]})}
function repSig(){if(!S)return '';return JSON.stringify({v:Object.keys(S.v).filter(function(k){return k.indexOf('s.')===0}).sort().map(function(k){return k+'='+S.v[k]}),r:recList().map(function(r){return [r.n,r.p,r.d||'',r.refer?1:0]})})}
function missPaint(){var m={};if(SHOWMISS)insMissing().forEach(function(k){m[k]=1});
  document.querySelectorAll('#paper .st').forEach(function(st){var b=st.querySelector('button[data-k]'),row=st.closest('.row,.cr')||st;row.classList.toggle('miss',!!(b&&m[b.dataset.k]))});
  if(SHOWMISS&&!Object.keys(m).length)SHOWMISS=false}
function reportText(){return 'Hi '+first(J.name)+', here is the inspection report for your '+(ymm(J)||'vehicle')+': '+J.report}
function insSendDraw(){if(!J||!S||!$('iProg'))return;
  var keys=insKeys(),miss=insMissing(),b=$('bLink'),snd=$('iSms'),st=$('iProg'),mb=$('iMiss');
  var stale=!!(J.report&&S.rep&&S.rep!==repSig()),recs=recList().length>0,needEst=irList().some(function(r){return Number(r.p)>0})&&!(J.rest&&J.rest.url);
  var ready=!miss.length&&!!J.report&&!stale&&!needEst;
  b.disabled=miss.length>0;mb.hidden=!miss.length;b.hidden=ready&&!stale;
  b.textContent=J.report?'Make the report again':'Make report';b.classList.toggle('pri',!ready);
  st.classList.toggle('ok',ready);
  st.textContent=miss.length?(keys.length-miss.length)+' of '+keys.length+' items marked. Mark every item before you can make and send the report.':
    (!J.report?'All '+keys.length+' items marked. Tap Make report.':
    (stale?'The inspection or recommendations changed after the report was made. Tap Make the report again before sending.':
    (needEst?'Making the recommendations estimate link...':
    (recs?'Ready. One text sends the report and the recommendations estimate.':'Ready. No recommendations, so the text sends just the report.'))));
  snd.hidden=!ready;
  if(ready){snd.textContent=recs?'Text the report + recommendations':'Text the report';snd.href=sms(J.phone,recs?irText():reportText());snd.dataset.tag=recs?'Recommendations':'Inspection report'}}
$('iMiss').addEventListener('click',function(){SHOWMISS=true;missPaint();var k=insMissing()[0];if(!k)return;var e=document.querySelector('#paper .st button[data-k="'+k+'"]');if(e)(e.closest('.row,.cr')||e).scrollIntoView({behavior:'smooth',block:'center'})});
/* ---------- recommendations: tap a red square, pick the work, it gets its own estimate ---------- */
var REC_CAT={hl:[['Headlight bulb replacement',0.3,[['bulbH','Headlight bulb']]],['Brake light bulb replacement',0.2,[['bulbB','Brake light bulb']]],['Turn signal bulb replacement',0.2,[['bulbT','Turn signal bulb']]]],
 bl:[['Back-up light bulb replacement',0.2,[['bulbR','Back-up light bulb']]]],
 ww:[['Wiper blades',0.2,[['wipers','Wiper blades']]],['Rear wiper blade',0.1,[['rwiper','Rear wiper blade']]]],
 wc:[['Windshield repair (refer to a glass shop)',0]],mg:[['Mirror or glass repair (refer to a shop)',0]],hn:[['Horn repair (refer to a shop)',0]],
 fc:[['Fuel cap replacement',0.1,[['fcap','Fuel cap']]]],cf:[['Cabin air filter',0.2,[['cabin','Cabin air filter']]]],
 dw:[['Warning light diagnosis (refer to a shop)',0]],sh:[['Shocks and struts (refer to a shop)',0]],st:[['Steering and suspension repair (refer to a shop)',0]],
 ex:[['Exhaust repair (refer to a shop)',0]],ol:[['Oil leak repair (refer to a shop)',0]],bh:[['Brake hose or line repair (refer to a shop)',0]],
 cv:[['CV axle or boot repair (refer to a shop)',0]],tl:[['Fluid leak repair (refer to a shop)',0]],
 fl:[['Coolant drain and fill',1,[['coolant','Coolant']]],['Power steering fluid exchange',0.5,[['psf','Power steering fluid']]]],
 af:[['Engine air filter',0.2,[['air','Engine air filter']]]],db:[['Serpentine belt replacement',0.6,[['belt','Serpentine belt']]]],
 ch:[['Hose replacement',0.8,[['hose','Hose']]]],rc:[['Radiator or condenser repair (refer to a shop)',0]],
 cr:[['Coolant drain and fill',1,[['coolant','Coolant']]]],bf:[['Brake fluid flush',0.8,[['bfluid','Brake fluid']]]],
 bt:[['Battery terminal cleaning',0.3,[]],['Battery terminal replacement',0.4,[['term','Battery terminal']]]],
 bc:[['Battery replacement',0.5,[['battery','Battery']]]]};
function recsFor(k){k=String(k||'').replace(/^s\./,'');var m=k.match(/^(LF|RF|LR|RR)([btw])$/);
  if(m){var fr=m[1][1]==='F'?'Front':'Rear',ax=fr.toLowerCase();
    if(m[2]==='b')return [[fr+' brake pads',1,[[ax+'pads',fr+' brake pads']]],[fr+' brake rotors',0.5,[[ax+'rotors',fr+' brake rotors']]]];
    if(m[2]==='t')return [['Tire rotation',0.5,[]],['Tire replacement (refer to a tire shop)',0]];
    return [['Tire rotation',0.5,[]],['Wheel alignment (refer to a shop)',0]]}
  return REC_CAT[k]||[]}
function areaLabel(k){k=String(k||'').replace(/^s\./,'');var m=k.match(/^(LF|RF|LR|RR)([btw])$/);
  if(m){var c=CORN.filter(function(x){return x[0]===m[1]})[0];return (c?tcase(c[1].toLowerCase()):m[1])+' '+({b:'brake',t:'tire',w:'tire wear'})[m[2]]}
  var f='';LEFT.forEach(function(g){g[1].forEach(function(it){if(it[0]===k)f=it[1]})});return f||({bt:'Battery terminals and cables',bc:'Battery condition'})[k]||''}
function recInfo(c){var n=c[0],h=Number(c[1])||0,refer=!h&&/refer/i.test(n),it=(PRICES||[]).filter(function(p){return cleanN(p.n).toLowerCase()===n.toLowerCase()})[0];
  var fixed=it&&it.p!==''&&it.p!=null?Number(it.p):'';
  return {h:fixed!==''?0:h,p:refer?'':(fixed!==''?fixed:(h>0?r2(h*laborRate()):'')),refer:refer,fixed:fixed!==''}}
function recList(){return (S&&S.recs||[]).filter(function(r){return String(r.n||'').trim()})}
function irList(){return recList().filter(function(r){return !r.refer})}
function recLocked(){return !!(J&&J.rest&&J.rest.status==='signed')}
function recOk(name){var a=J&&J.rest&&J.rest.status==='signed'&&J.rest.approved;return !!(a&&a.indexOf(String(name||'').trim())>=0)}
function recAddItem(c,k){if(!S)return;if(S.recs.some(function(r){return r.n===c[0]}))return;var inf=recInfo(c);
  var nr={n:c[0],d:'',area:k||'',h:inf.h||'',p:inf.h>0?feeUp(inf.p):inf.p,pc:0,refer:inf.refer?1:0,parts:c[2]||null,fi:1};ensureRecParts(nr);S.recs.push(nr);
  recRepriceSave(true);if(typeof XREADY!=='undefined'&&XREADY&&!$('tx').hidden)xDraw()}
function recSheet(k,title){var list=recsFor(k),o=el('div','twsheet'),b=el('div','twbox');o.appendChild(b);o.setAttribute('role','dialog');
  b.appendChild(el('h3','',title?'Recommend for: '+title:'Add a recommendation'));var lst=el('div','rclist');b.appendChild(lst);
  function draw(){lst.innerHTML='';
    list.forEach(function(c){var inf=recInfo(c),has=S.recs.some(function(r){return r.n===c[0]});var r=el('div','rcrow'),t=el('div','rct');t.appendChild(el('b','',c[0]));
      t.appendChild(el('small','',inf.refer?'Refer out. No charge from you.':(inf.fixed?money(inf.p)+' fixed price':inf.h+' hr x '+money(laborRate())+' = '+money(r2(inf.h*laborRate()))+' labor + parts')));r.appendChild(t);
      var bt=el('button',has?'':'pri',has?'Added':'Add');bt.type='button';bt.disabled=has;bt.addEventListener('click',function(){recAddItem(c,k);draw()});r.appendChild(bt);lst.appendChild(r)});
    if(!list.length)lst.appendChild(el('p','hint','No preset recommendations for this item. Add your own below.'))}
  draw();
  var cw=el('div','rccust'),cn=el('input'),ch=el('input'),ca=el('button','','Add');cn.type='text';cn.placeholder='Other recommendation';cn.setAttribute('aria-label','Other recommendation');
  ch.type='number';ch.inputMode='decimal';ch.step='0.1';ch.placeholder='Hrs';ch.setAttribute('aria-label','Labor hours');ca.type='button';
  ca.addEventListener('click',function(){var n=cn.value.trim();if(!n)return;recAddItem([n,Number(ch.value)||0,null],k);cn.value='';ch.value='';draw()});
  cw.appendChild(cn);cw.appendChild(ch);cw.appendChild(ca);b.appendChild(cw);
  var ac=el('div','acts'),cl=el('button','pri','Done');cl.type='button';cl.addEventListener('click',function(){o.remove()});ac.appendChild(cl);b.appendChild(ac);
  o.addEventListener('click',function(e){if(e.target===o)o.remove()});document.body.appendChild(o)}
function recReprice(){if(!S||recLocked())return false;var ch=false,rate=laborRate();
  S.recs.forEach(function(r){ensureRecParts(r);if(r.refer||!(r.h>0)||r.man)return;if(hasOil(r.pts)&&!XREADY)return;var pc=partsCostOf(r.pts),p=r.fi?feeUp(r.h*rate+pc):r2(r.h*rate+pc);if(r.pc!==pc||r.p!==p){r.pc=pc;r.p=p;ch=true}});return ch}
function recRepriceSave(force){if(recReprice()||force){irDraw();irPaint();touch();recSync()}}
var recT=null,recBusy=false;
function recSync(){clearTimeout(recT);recT=setTimeout(recMake,2500);xSyncSoon()}
async function recMake(){if(!J||!S||recBusy||recLocked())return;if(!irList().some(function(r){return Number(r.p)>0})){recDrawEst();return}
  recBusy=true;var j0=J;try{clearTimeout(saveT);await flush();var r=await gs('makeEstimate',[j0.row,j0.ts,'rec']);if(r)j0.rest=Object.assign({},r.status==='signed'&&j0.rest?j0.rest:{},r)}
  catch(e){if(J===j0)$('recEst').textContent='Could not make the recommendations estimate: '+errText(e)}
  recBusy=false;if(J===j0){recDrawEst();irPaint()}}
function recDrawEst(){var e=J&&J.rest,b=$('recEst');if(!b)return;b.classList.toggle('ok',!!(e&&e.status==='signed'));
  if(!irList().length){b.hidden=true;return}b.hidden=false;
  if(!e||!e.url){b.textContent='Recommendations estimate: making the link...';insSendDraw();return}
  b.textContent=e.status==='signed'?'✓ Approved by '+(e.name||'the customer')+': '+((e.approved||[]).join(', ')||'nothing')+' ('+money(e.total)+'). It is added to the bill and invoice.':(e.status==='changed'?'Recommendations changed after approval. The customer needs to approve again.':'Recommendations estimate is ready. Not approved yet. It goes out with the report from the button at the top.')}
function irText(){var L=recList();if(!L.length)return '';var pr=L.filter(function(r){return !r.refer}),rf=L.filter(function(r){return r.refer});
  var t='Hi '+first(J.name)+', here is what I found on your '+(ymm(J)||'vehicle')+' today:'+(pr.length?'\n'+pr.map(function(r){return '- '+String(r.n).trim()}).join('\n'):'');
  if(rf.length)t+='\nI would have a shop check: '+rf.map(function(r){return String(r.n).replace(/\s*\(refer[^)]*\)\s*/i,'').trim().toLowerCase()}).join(', ')+'.';
  if(J.rest&&J.rest.url&&pr.length)t+='\nPhotos and approval: '+J.rest.url;
  if(J.report)t+='\nFull report: '+J.report;
  return t}
function irPrice(r){var v=r&&r.p;return v===''||v==null||isNaN(Number(v))||Number(v)<=0?'':money(v)}
function irNorm(s){return String(s||'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim()}
function irPhotos(name){var n=irNorm(name);if(n.length<3||!S)return [];
  return S.photos.filter(function(ph){var c=irNorm(ph.cap);return c.length>=3&&(c===n||c.indexOf(n)>=0||n.indexOf(c)>=0)})}
function irPaint(){
  if(!S)return;var L=recList(),b=$('recBlk'),p=$('recPaper');if(!b||!p)return;
  b.hidden=!L.length;p.innerHTML='';
  var ch=false;L.forEach(function(r){var ids=irPhotos(r.n).map(function(ph){return ph.id});if(JSON.stringify(ids)!==JSON.stringify(r.ph||[])){r.ph=ids;ch=true}
    var d=el('div','',String.fromCharCode(8226)+' '+String(r.n).trim()+(String(r.d||'').trim()?' - '+String(r.d).trim():'')+(irPrice(r)?'  ('+irPrice(r)+')':''));
    irPhotos(r.n).forEach(function(ph){var im=document.createElement('img');im.alt=ph.cap||'Photo';if(PH[ph.id])im.src=PH[ph.id];else im.hidden=true;var w=el('div','recimg');w.appendChild(im);d.appendChild(w)});
    p.appendChild(d)});
  if(ch){touch();recSync()}
  irMarks();recDrawEst();insSendDraw()}
function irDraw(){
  var box=$('recRows');box.innerHTML='';if(!S)return;var lock=recLocked();
  if(!S.recs.length)box.appendChild(el('div','emp','None yet. Tap a red square on the inspection sheet to pick recommendations.'));
  S.recs.forEach(function(r,i){
    var row=el('div','qline'),n=el('input'),pr=el('input'),d=el('input'),x=el('button','qx','×');
    n.type='text';n.value=r.n||'';n.setAttribute('aria-label','Recommendation');
    pr.type='number';pr.inputMode='decimal';pr.placeholder=r.refer?'Refer':'$';pr.value=r.refer||r.p===''||r.p==null?'':r.p;pr.disabled=!!r.refer||lock;pr.setAttribute('aria-label','Recommendation price');
    pr.addEventListener('input',function(){r.p=pr.value===''?'':Number(pr.value);if(r.h>0)r.man=1;irPaint();touch();recSync()});
    d.type='text';d.value=r.d||'';d.placeholder='Why (short, the customer sees this)';d.setAttribute('aria-label','Why');
    x.type='button';x.setAttribute('aria-label','Remove recommendation');x.disabled=lock;
    n.addEventListener('input',function(){r.n=n.value;irPaint();touch();recSync()});
    d.addEventListener('input',function(){r.d=d.value;irPaint();touch();recSync()});
    x.addEventListener('click',function(){S.recs.splice(i,1);irDraw();irPaint();touch();recSync();if(XREADY&&!$('tx').hidden)xDraw()});
    row.appendChild(n);row.appendChild(pr);row.appendChild(x);box.appendChild(row);
    var info=r.refer?'Refer out. Listed for the customer with no price.':(r.h>0&&!r.man?r.h+' hr x '+money(laborRate())+' = '+money(r2(r.h*laborRate()))+' labor + parts '+(Number(r.pc)>0?money(r.pc):'(price them on the Parts tab)'):(r.man?'You typed this price.':'Fixed price.'));
    var sm=el('small','rcinfo',info);if(r.man&&r.h>0){var ub=el('button','lnk','Use labor + parts');ub.type='button';ub.addEventListener('click',function(){delete r.man;recRepriceSave(true)});sm.appendChild(document.createTextNode(' '));sm.appendChild(ub)}
    var np=irPhotos(r.n).length;if(np)sm.appendChild(document.createTextNode(' '+np+(np>1?' photos':' photo')+' attached (caption matches).'));
    box.appendChild(sm);var r2w=el('div','acts');r2w.style.marginTop='4px';r2w.appendChild(d);box.appendChild(r2w);
    if(!r.refer){ensureRecParts(r);box.appendChild(partsEditor(function(c){if(c&&!r.pts)r.pts=[];return r.pts||[]},function(){if(recReprice())pr.value=r.p===''||r.p==null?'':r.p;irPaint();touch();recSync()},function(){return r.n},lock))}})}
$('recAdd').addEventListener('click',function(){if(S)recSheet('',null)});
/* ---------- views ---------- */
function show(v){$('vList').hidden=v!=='list';$('vJob').hidden=v!=='job';$('vNew').hidden=v!=='new';$('vPrices').hidden=v!=='prices';$('vRem').hidden=v!=='rem';$('vSched').hidden=v!=='sched';
  $('bnav').hidden=v==='job'||v==='new';document.body.classList.toggle('injob',v==='job'||v==='new');
  [['nJobs','list'],['nSched','sched'],['nRem','rem'],['bPrices','prices']].forEach(function(p){$(p[0]).classList.toggle('on',p[1]===v)});window.scrollTo(0,0)}
/* stage of a job: what to do next */
function mapsUrl(addr){return 'https://www.google.com/maps/dir/?api=1&travelmode=driving&destination='+encodeURIComponent(String(addr||'')+(/\bfl\b|florida/i.test(addr||'')?'':', FL'))}
function stage(j){var paid=j.paid!==''&&j.paid!=null;
  if(paid&&j.done)return 'done';
  if(paid)return 'finish';
  if(j.done)return 'bill';
  if(j.texted)return 'quoted';
  return 'new'}
var STAGES={new:['Needs quote','Price it and text the quote'],quoted:['Quoted','Get parts, then do the job'],bill:['Get paid','Text the bill'],finish:['Paid','Mark the work done'],done:['Done','All finished']};
var STAGE_TABS=[['open','Open'],['new','Needs quote'],['quoted','Quoted'],['bill','Get paid'],['done','Done']];
function tab(t){var chg=TAB!==t;TAB=t;if(chg&&!$('vJob').hidden&&window.scrollY>80)window.scrollTo(0,0);setTimeout(function(){if(typeof renderNext==='function')renderNext()},0);if(t==='p'){setTimeout(autoPayLink,0);setTimeout(paidCheckJob,0)}if(t==='x'&&typeof xDraw==='function'&&typeof J!=='undefined'&&J)xDraw();if(t==='q'&&typeof QREADY!=='undefined'&&QREADY&&J)qDraw();['q','i','p','x','m'].forEach(function(k){$('t'+k).hidden=k!==t;$('b'+k).classList.toggle('on',k===t)})}
function renderList(){
  var q=$('search').value.trim().toLowerCase(),l=$('list');l.innerHTML='';
  var counts={};JOBS.forEach(function(j){var s=stage(j);counts[s]=(counts[s]||0)+1;if(s!=='done')counts.open=(counts.open||0)+1});
  var st=$('stages');st.innerHTML='';STAGE_TABS.forEach(function(p){var bt=el('button',p[0]===flt?'on':'',p[1]+(counts[p[0]]?' '+counts[p[0]]:''));bt.type='button';bt.setAttribute('role','tab');bt.setAttribute('aria-selected',p[0]===flt?'true':'false');bt.addEventListener('click',function(){flt=p[0];renderList()});st.appendChild(bt)});
  var rows=JOBS.filter(function(j){var s=stage(j);return (flt==='open'?s!=='done':s===flt)&&(!q||(j.name+' '+j.jobNo+' '+ymm(j)+' '+j.phone+' '+last10(j.phone)).toLowerCase().indexOf(q)>=0)});
  if(!rows.length){l.appendChild(el('p','emp',JOBS.length?(q?'Nothing matches your search.':'Nothing here right now.'):'No bookings yet. New form bookings show up here.'));return}
  rows.forEach(function(j){var c=el('button','card');c.type='button';var s=stage(j);
    var l1=el('div','l1');l1.appendChild(el('span','cn',j.name));l1.appendChild(el('span','chip st-'+s,STAGES[s][0]));c.appendChild(l1);
    c.appendChild(el('small','cv',[ymm(j),j.jobNo?'#'+j.jobNo:''].filter(Boolean).join('  \u00b7  ')));
    var w=prettyWhen(j.when);if(w)c.appendChild(el('small','cw',w+(j.loc?'  \u00b7  '+j.loc:'')));
    if(s!=='done')c.appendChild(el('small','cx','Next: '+STAGES[s][1]));
    if(j.notes)c.appendChild(el('small','','Note: '+(j.notes.length>90?j.notes.slice(0,90)+'...':j.notes)));
    c.addEventListener('click',function(){openJob(j)});l.appendChild(c)})}
async function loadJobs(){
  $('listMsg').textContent='Loading...';
  try{JOBS=await gs('getJobs');$('listMsg').textContent='';renderList();loadInbox();paidCheck()}
  catch(e){$('listMsg').textContent='Could not read the sheet: '+errText(e)}}
function amt(){var a=$('pAmt').value;return a!==''?Number(a):(J.override!==''&&J.override!=null?Number(J.override):Number(J.quote)||0)}
function renderPay(){
  $('pDone').checked=!!J.done;var hp=J.paid!==''&&J.paid!=null;$('pPaid').checked=hp;$('pAmt').dataset.man=hp?'1':'';$('pAmt').dataset.sync='';$('pAmt').value=hp?J.paid:(J.override!==''&&J.override!=null?J.override:(Number(J.quote)||''));$('pParts').value=J.parts===''||J.parts==null?'':J.parts;payLinks();payProfit();payVis()}
/* One text at the end: the inspection report, the invoice and the pay link together. */
function billText(){var tot=amt();return 'Hi '+first(J.name)+', all done on your '+(ymm(J)||'vehicle')+'. Thanks for choosing Great Dane Auto Care!'+(J.report?'\nInspection report: '+J.report:'')+'\nTotal: '+money(tot)+(depPaid()?'\nParts deposit paid: '+money(depPaid())+'\nBalance due: '+money(tot-depPaid()):'')+(invPage()?'\nInvoice and payment: '+invUrl():(invUrl()?'\nInvoice: '+invUrl():'')+((payUrl()||CFG.square)?'\nPay by card: '+(payUrl()||CFG.square):''))}
function depDue(){var e=J&&J.est;return e&&Number(e.dep)>0?Number(e.dep):0}
function depPaid(){var e=J&&J.est;return e&&Number(e.depPaid)>0?Number(e.depPaid):0}
function invPage(){var u=invUrl();return /\/i\?[A-Za-z0-9]{10,}$/.test(u)&&!$('pPaid').checked?u:''}
function reviewText(){return 'Thanks again, '+first(J.name)+'! If you were happy with the service, a quick review would mean a lot:'+(CFG.review?' '+CFG.review:'')}
/* The invoice is a PDF, so it is remade whenever anything on it changes: amount, quote lines, parts, odometer, plate, pay link, paid or how they paid. */
function invKey(){var s=[amt(),X.odo||'',X.tag||'',payUrl(),$('pPaid').checked?1:0,$('pMethod').value,JSON.stringify((Q.lines||[]).map(function(l){return [l.n,l.p,l.q||'']})),JSON.stringify(xSnapshot(),function(k,v){return k==='sa'?undefined:v}),JSON.stringify(J.rest&&J.rest.approved||null)].join('|'),h=5381;
  for(var i=0;i<s.length;i++)h=((h<<5)+h+s.charCodeAt(i))|0;return (h>>>0).toString(36)}
function invUrl(){if(!J||!J.inv||!J.inv.url)return '';if(!(XREADY&&QREADY))return Math.abs(Number(J.inv.amt)-amt())<0.005?J.inv.url:'';return J.inv.key===invKey()?J.inv.url:''}
function invDraw(){var i=$('pInvInfo'),a=$('pInvL'),u=invUrl();a.hidden=!u;$('pInv').hidden=!!u;if(u)a.href=u;
  i.textContent=u?'Invoice ready for '+money(J.inv.amt)+'. It goes in the bill text.':(J.inv&&J.inv.url?'Something on the invoice changed. Updating it...':(X&&X.odo?'No invoice yet. Tap Make invoice.':'Enter the odometer reading, then tap Make invoice.'))}
function payUrl(){var t=amt();return J&&J.pay&&J.pay.url&&Math.abs(Number(J.pay.amt)-t)<0.005?J.pay.url:''}
function payLinks(){
  var inf=$('pLinkInfo');$('pLink').hidden=!!CFG.card&&!(J.pay&&J.pay.url);
  if(J.pay&&J.pay.url){inf.textContent=payUrl()?('Pay link ready for '+money(J.pay.amt)+'. It goes in the bill text.'):('The amount changed since the pay link was made for '+money(J.pay.amt)+'. Tap Make pay link again.')}
  else if(CFG.card)inf.textContent='';
  else inf.textContent=CFG.square?'No exact pay link yet. Tap Make pay link, or the bill uses your any-amount Square link.':'No pay link yet. Tap Make pay link before texting the bill.';
  $('pBill').href=sms(J.phone,billText());invDraw();
  $('pRev').href=sms(J.phone,reviewText());
  $('pHint').hidden=!!((CFG.square||payUrl())&&CFG.review);$('pLink').hidden=!!payUrl();autoPayLink();autoInv()}
function renderInsp(){
  var has=!!J.report;$('iLinkBox').hidden=!has;$('iSms').hidden=true;SHOWMISS=false;
  if(has){var a=$('iLink');a.textContent=J.report;a.href=J.report}
  insSendDraw()}
async function openJob(j){
  if(xT)xFlush();if(mT)mFlush();
  J=j;S=null;show('job');
  $('jTitle').textContent=(j.jobNo?'#'+j.jobNo+'  ':'')+j.name;
  $('jbName').textContent=j.name;$('jbVeh').textContent=[ymm(j),j.jobNo?'#'+j.jobNo:''].filter(Boolean).join(' \u00b7 ');
  $('aCall').href='tel:+1'+last10(j.phone);$('aText').href='sms:+1'+last10(j.phone);
  $('aMap').href=mapsUrl(j.loc);$('aMap').hidden=!j.loc;
  $('jSub').textContent=[ymm(j),fmtPh(j.phone)].filter(Boolean).join(' - ');
  $('jNote').hidden=!j.notes;$('jNoteT').textContent=j.notes||'';
  $('qMsg').dataset.edited='';
  renderQuote();renderAppt();renderPay();renderInsp();twUi();seenMark(j.ts);tab('q');loadQuote();loadParts();loadMsgs();loadPay();say('Loading inspection...');
  try{var raw=await gs('getInspection',[j.ts]);S=raw?Object.assign(newIns(j),JSON.parse(raw)):newIns(j);if(!S.v)S.v={};if(!S.photos)S.photos=[];if(!Array.isArray(S.recs))S.recs=[];say('')}
  catch(e){S=newIns(j);say('Could not load the saved inspection: '+errText(e))}
  irDraw();paint();renderNext();window.scrollTo(0,0)}
/* next-step card: one obvious button for what to do now */
/* Quoted jobs go parts -> inspection -> work done, decided by what is finished, not by which tab is open,
   so the button never sends you to a tab whose button sends you back. */
function partsReady(){if(!XREADY)return false;if(num(J.parts)>0||(X.rec&&X.rec.length))return true;
  try{return xSnapshot().filter(function(o){return String(o.n||'').trim()}).every(function(o){return o.pr!==''&&o.pr!=null})}catch(e){return true}}
function quotedStep(){if(J.report)return 'work';if(depDue()&&!depPaid()&&!(num(J.parts)>0))return 'dep';if(TAB==='i')return 'insp';return partsReady()?'insp':'parts'}
function renderNext(){if(!J)return;var s=stage(J),box=$('nextBox');box.hidden=false;
  if(s==='quoted'){var qs=quotedStep(),Q3={parts:['Get the parts','Prices and stores are on the Parts tab. Snap the receipt when you buy them.','Open parts','x'],
      insp:['Do the inspection','Mark every item, then make the report and text it. Skipping it? Check Work done on the Pay tab.','Open inspection','i'],
      work:['Finish the job','When the work is done, mark it done to bill the customer.','Mark work done',''],
      dep:['Wait for the parts deposit',(J.est&&J.est.status==='signed'?'Signed. ':'Not signed yet. ')+'Parts are over $200, so the customer pays '+money(depDue())+' on the estimate page before you buy them.','Open parts','x']}[qs];
    $('nextT').textContent=Q3[0];$('nextS').textContent=Q3[1];$('nextBtn').textContent=Q3[2];$('nextBtn').hidden=!!Q3[3]&&TAB===Q3[3];return}
  var map={new:['Price the quote and text it','Prices fill in from your price list. Check them, then tap Text the quote.','Go to quote'],
    quoted:['Get the parts, then do the job','Parts are listed for you. Do the inspection while you work.','Open parts'],
    bill:['Get paid','One text before you leave: inspection report, invoice and pay link.','Open pay'],
    finish:['Mark the work done','Payment is recorded. Check Work done to close the job.','Mark done'],
    done:['Ask for a review','Happy customers bring the next ones.','Text review request']};
  var m=map[s],here={new:'q',quoted:'x',bill:'p',finish:'p',done:'p'}[s]===TAB,lab=m[2];
  if(here)lab={new:'Text the quote',quoted:'Start inspection',bill:'Text the bill',finish:'Mark done',done:'Text review request'}[s];
  var hide=here&&(s==='new'||s==='bill'||s==='finish'||(s==='done'&&!$('pRev').hidden));
  if(s==='done'){var rw=reviewSent();if(rw){m=['All finished. Review sent '+rw.split(',')[0]+'.','Review request sent '+rw+'.'];hide=true}}
  if(s==='bill'){var bw=billWhen();if(bw){m=['Bill sent '+bw.split(',')[0]+'. Waiting on payment.','Bill sent '+bw+'. Check Paid on the Pay tab when the money comes in.'];lab=TAB==='p'?'Text the bill again':'Open pay'}}
  $('nextT').textContent=m[0];$('nextS').textContent=m[1];$('nextBtn').textContent=lab;$('nextBtn').hidden=hide}
$('nextBtn').addEventListener('click',function(){var s=stage(J);
  if(s==='new'){if(TAB==='q'){nextSend('qSms')}else{tab('q');$('qLines').scrollIntoView({behavior:'smooth',block:'start'})}}
  else if(s==='quoted'){var qs=quotedStep();if(qs==='parts'||qs==='dep')tab('x');else if(qs==='insp')tab('i');else{tab('p');$('pDone').checked=true;$('pDone').dispatchEvent(new Event('change'))}}
  else if(s==='bill'){if(TAB==='p'){nextSend('pBill')}else tab('p')}
  else if(s==='finish'){tab('p');$('pDone').checked=true;$('pDone').dispatchEvent(new Event('change'))}
  else {tab('p');nextSend('pRev')}});
function nextSend(id){var a=$(id);if(twOn()){a.click();return}var h=a.getAttribute('href');a.click();if(h)location.href=h}
async function saveJob(f,silent){
  if(!silent)$('jMsg').textContent='';
  var j0=J;
  try{var r=await gs('saveJob',[j0.row,j0.ts,f]);if(r&&J===j0){Object.assign(J,r);renderNext();if(silent){payLinks();qMsgAuto()}else{renderPay();qMsgAuto()}return true}}
  catch(e){$('jMsg').textContent=errText(e)}
  return false}
$('bBack').addEventListener('click',async function(){await qFlush();if(pT)await payFlush();show('list');loadJobs()});
$('nJobs').addEventListener('click',function(){show('list');renderList()});
/* New job: a customer who called or texted. Same services as the booking page (book.html SVC) - keep the two lists matching the Google Form. */
var NW_SVC=[['Synthetic oil change','Synthetic oil & filter change'],['Conventional oil change','Conventional oil & filter change'],['Tire rotation','Tire rotation'],['Engine air filter','Engine air filter replacement'],['Cabin air filter','Cabin air filter replacement'],['Wiper blades','Wiper blade replacement'],['Battery','Battery replacement'],['Bulb','Bulb replacement'],
  ['Brake pads','Brake pad replacement'],['Brake pads and rotors','Brake pad and rotor replacement'],['Spark plugs / coils','Spark plug replacement'],['Serpentine belt','Belt replacement'],['Hose','Hose replacement'],['Starter','Starter replacement'],['Alternator','Alternator replacement'],['Water pump','Water pump replacement'],['Radiator','Radiator replacement'],['Valve cover gasket','Valve cover gasket replacement'],
  ['Struts','Strut replacement'],['Tie rods','Tie rod replacement'],['Sway bar links','Sway bar link replacement'],['Control arms','Control arm replacement'],['Ball joints','Ball joint replacement'],['Wheel bearing','Wheel bearing replacement'],['Coilovers','Coilover install'],['Other','Other']];
(function(){var b=$('nwSvc');NW_SVC.forEach(function(s){var l=el('label','nchip');var i=document.createElement('input');i.type='checkbox';i.value=s[1];l.appendChild(i);l.appendChild(document.createTextNode(s[0]));b.appendChild(l)});
  var h=$('nwHour');for(var k=7;k<=19;k++){var o=document.createElement('option');o.value=k;o.textContent=(k%12||12)+':00 '+(k<12?'AM':'PM');h.appendChild(o)}})();
var NW_EDIT=null;
function newOpen(j){NW_EDIT=j||null;var ed=!!j;
  ['nwName','nwPhone','nwVin','nwYmm','nwAddr','nwDay','nwNotes'].forEach(function(i){$(i).value=''});$('nwHour').value='any';$('nwThere').value='';$('nwOwn').checked=false;$('nwOk').checked=false;
  [].forEach.call(document.querySelectorAll('#nwSvc input'),function(i){i.checked=false});$('nwMsg').textContent='';$('nwSave').disabled=false;
  $('nwTitle').textContent=ed?'Edit details':'New job';$('nwSub').textContent=ed?(j.jobNo?'Job #'+j.jobNo:''):'Fill in what you have. Add the rest later.';
  $('nwSave').textContent=ed?'Save details':'Add job';$('nwWhen').hidden=ed;$('nwExtra').hidden=ed;
  if(ed){var ph=last10(j.phone);$('nwName').value=/^new customer$/i.test(j.name)?'':j.name;$('nwPhone').value=ph.length===10?ph.slice(0,3)+'-'+ph.slice(3,6)+'-'+ph.slice(6):'';
    var v=String(j.vin||'').toUpperCase().replace(/[^A-Z0-9]/g,'');$('nwVin').value=v.length===17?v:'';$('nwYmm').value=[j.year,j.make,j.model].join(' ').trim();
    $('nwAddr').value=/^to be confirmed$/i.test(j.loc||'')?'':(j.loc||'');$('nwThere').value=/^yes/i.test(j.there||'')?'yes':/^no/i.test(j.there||'')?'no':'';$('nwOk').checked=/^yes/i.test(j.ok||'');$('nwOwn').checked=/^\s*y/i.test(j.own||'');
    var have=String(j.svc||'');[].forEach.call(document.querySelectorAll('#nwSvc input'),function(i){i.checked=have.indexOf(i.value)>=0&&!(i.value==='Other'&&/Still need:[^\n]*services/.test(j.notes||''))})}
  show('new');setTimeout(function(){$('nwName').focus()},50)}
$('bNew').addEventListener('click',function(){newOpen()});
$('bEdit').addEventListener('click',function(){if(J)newOpen(J)});
$('nwBack').addEventListener('click',function(){var j=NW_EDIT;NW_EDIT=null;if(j)openJob(j);else{show('list');renderList()}});
$('nwPhone').addEventListener('input',function(){var d=this.value.replace(/\D/g,'').replace(/^1(?=\d{10}$)/,'').slice(0,10);this.value=d.length>6?d.slice(0,3)+'-'+d.slice(3,6)+'-'+d.slice(6):d.length>3?d.slice(0,3)+'-'+d.slice(3):d});
$('nwSave').addEventListener('click',async function(){var m=$('nwMsg'),b=this;
  var d={svc:[].map.call(document.querySelectorAll('#nwSvc input:checked'),function(i){return i.value}),name:$('nwName').value.trim(),phone:$('nwPhone').value,vin:$('nwVin').value.trim(),ymm:$('nwYmm').value.trim(),
    addr:$('nwAddr').value.trim(),day:$('nwDay').value,hour:$('nwHour').value,there:$('nwThere').value,notes:$('nwNotes').value.trim(),own:$('nwOwn').checked,ok:$('nwOk').checked};
  if(NW_EDIT){b.disabled=true;m.textContent='Saving...';var j0=NW_EDIT;
    try{var nj=await gs('saveJob',[j0.row,j0.ts,{cust:{name:d.name,phone:d.phone,vin:d.vin,ymm:d.ymm,loc:d.addr,svc:d.svc,there:d.there,ok:d.ok,own:d.own}}]);
      JOBS=await gs('getJobs');var j=JOBS.filter(function(x){return x.ts===j0.ts})[0]||nj;NW_EDIT=null;if(j)openJob(j);else{show('list');renderList()}}
    catch(e){m.textContent=errText(e);b.disabled=false}return}
  b.disabled=true;m.textContent='Adding the job...';
  try{var r=await gs('addJob',[d]);JOBS=await gs('getJobs');var j=r&&r.ts?JOBS.filter(function(x){return x.ts===r.ts})[0]:null;
    if(j){show('list');renderList();openJob(j)}else{show('list');renderList();$('listMsg').textContent='Job added. It may take a moment to show up; tap refresh if you do not see it.'}}
  catch(e){m.textContent=errText(e);b.disabled=false}});
$('nRem').addEventListener('click',function(){show('rem');renderRem()});
/* oil change reminders: due 6 months after the last one, listed from 2 weeks before */
function jobDate(j){var m=String(j.when||j.ts||'').match(/(\d+)\/(\d+)\/(\d{4})/);return m?new Date(+m[3],+m[1]-1,+m[2]):null}
function renderRem(){var box=$('remList');box.innerHTML='';var by={},now=new Date();
  JOBS.forEach(function(j){if(!j.done||!/oil/i.test(j.svc||''))return;var d=jobDate(j);if(!d)return;var k=last10(j.phone)||j.name;if(!by[k]||by[k].d<d)by[k]={j:j,d:d}});
  var list=Object.keys(by).map(function(k){var x=by[k];x.due=new Date(x.d.getFullYear(),x.d.getMonth()+6,x.d.getDate());x.left=Math.round((x.due-now)/864e5);return x}).filter(function(x){return x.left<=14}).sort(function(a,b){return a.left-b.left});
  if(!list.length){box.appendChild(el('p','emp','Nobody is due yet. Oil change customers show up here 2 weeks before they hit 6 months from their service date.'));return}
  list.forEach(function(x){var j=x.j,c=el('div','card rem');
    var l1=el('div','l1');l1.appendChild(el('span','cn',j.name));l1.appendChild(el('span','chip '+(x.left<=0?'st-bill':'st-quoted'),x.left<=0?'Due now':'Due in '+x.left+' days'));c.appendChild(l1);
    c.appendChild(el('small','cv',ymm(j)+'  \u00b7  last oil change '+x.d.toLocaleDateString()));
    var t='Hi '+first(j.name)+', it\u2019s Dane with Great Dane Auto Care. Your '+(ymm(j)||'vehicle')+' is due for an oil change. '+(CFG.book?'Book a time here: '+CFG.book:'Reply with a day that works and I\u2019ll come to you.');
    var a=el('a','btn pri','Text reminder');a.href=sms(j.phone,t);a.target='_top';var r=el('div','acts');r.appendChild(a);c.appendChild(r);box.appendChild(c)})}
['q','i','p','x','m'].forEach(function(k){$('b'+k).addEventListener('click',function(){tab(k)})});
$('search').addEventListener('input',renderList);


/* ---------- appointments ---------- */
var TRAVEL=30; /* minutes between jobs for driving */
function pad2(n){return ('0'+n).slice(-2)}
function isoLocal(d){return d.getFullYear()+'-'+pad2(d.getMonth()+1)+'-'+pad2(d.getDate())+'T'+pad2(d.getHours())+':'+pad2(d.getMinutes())}
function apptDate(s){var m=String(s||'').match(/(\d{4})-(\d\d)-(\d\d)[T ](\d{1,2}):(\d\d)/);return m?new Date(+m[1],+m[2]-1,+m[3],+m[4],+m[5]):null}
function fmtTime(d){var h=d.getHours();return (h%12||12)+':'+pad2(d.getMinutes())+' '+(h>=12?'PM':'AM')}
function apptInfo(s){var d=apptDate(s);if(!d)return null;var days=['Sun','Mon','Tue','Wed','Thu','Fri','Sat'],mons=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];return {d:d,day:days[d.getDay()]+' '+mons[d.getMonth()]+' '+d.getDate(),time:fmtTime(d)}}
function reqDate(j){var m=String(j.when||'').match(/(\d+)\/(\d+)\/(\d{4})[ ,]+(\d+):(\d+)/);return m?new Date(+m[3],+m[1]-1,+m[2],+m[4],+m[5]):null}
var EST=[[/oil/,45],[/tire rotation|rotation/,20],[/battery/,30],[/rotor/,90],[/brake|pad/,60],[/spark/,60],[/belt/,60],[/hose/,45],[/cabin/,10],[/engine air|air filter/,10],[/wiper/,10],[/bulb|headlight/,15]];
function estMin(names){var t=0;names.forEach(function(n){n=String(n||'').toLowerCase();for(var i=0;i<EST.length;i++){if(EST[i][0].test(n)){t+=EST[i][1];break}}});return Math.max(30,Math.ceil((t||45)/15)*15)}
function jobMin(j){if(j.dur)return Number(j.dur);var n=(j===J&&Q.lines.length)?Q.lines.map(function(l){return l.n}):parseSvc(j.svc).map(function(l){return l.n});return estMin(n)}
function clashes(j,start,dur){var s=start.getTime(),e=s+dur*60000,out=[];
  JOBS.forEach(function(o){if(o===j||o.ts===j.ts||!o.appt||(o.done&&o.paid!==''&&o.paid!=null))return;var d=apptDate(o.appt);if(!d)return;
    var os=d.getTime(),oe=os+(Number(o.dur)||60)*60000;if(s<oe+TRAVEL*60000&&os<e+TRAVEL*60000)out.push(o)});return out}
(function(){var s=$('aDur');[15,30,45,60,75,90,120,150,180,240].forEach(function(m){var o=el('option','',m<60?m+' min':(m%60?Math.floor(m/60)+' hr '+(m%60)+' min':(m/60)+(m===60?' hour':' hours')));o.value=m;s.appendChild(o)})})();
function renderAppt(){if(!J)return;if(typeof altDraw==='function')altDraw();var d=J.appt?apptDate(J.appt):reqDate(J),m=jobMin(J);
  $('aDate').value=d?isoLocal(d).slice(0,10):'';$('aTime').value=d?isoLocal(d).slice(11,16):'';
  var near=[15,30,45,60,75,90,120,150,180,240].reduce(function(a,b){return Math.abs(b-m)<Math.abs(a-m)?b:a});$('aDur').value=String(near);
  $('aClear').hidden=!J.appt;$('aSave').textContent=J.appt?'Update appointment':'Set appointment';
  var ai=J.appt?apptInfo(J.appt):null;$('aInfo').textContent=ai?'Booked '+ai.day+', '+ai.time+' (on your Google Calendar). Times include about '+TRAVEL+' minutes of driving between jobs when checking overlaps.':'Starts as the time they asked for. Length is estimated from the services; change it if needed.';
  apptCheck()}
function apptCheck(){var dv=$('aDate').value,tv=$('aTime').value,w=$('aWarn');w.textContent='';w.className='awarn';if(!dv||!tv)return;
  var st=new Date(dv+'T'+tv),c=clashes(J,st,+$('aDur').value);
  if(c.length){w.className='awarn bad';w.textContent='Overlaps with '+c.map(function(o){var i=apptInfo(o.appt);return o.name+' at '+i.time}).join(', ')+' (including drive time).'}
  else{var day=JOBS.filter(function(o){return o.ts!==J.ts&&o.appt&&String(o.appt).slice(0,10)===dv}).length;w.className='awarn ok';w.textContent=day?'No overlap. '+day+' other job'+(day>1?'s':'')+' that day.':'Nothing else booked that day.'}}
['aDate','aTime','aDur'].forEach(function(i){$(i).addEventListener('change',apptCheck)});
$('aSave').addEventListener('click',async function(){var dv=$('aDate').value,tv=$('aTime').value;if(!dv||!tv){$('aWarn').textContent='Pick a date and time.';return}
  var st=new Date(dv+'T'+tv),iso=isoLocal(st),dur=+$('aDur').value,j0=J,b=this;b.disabled=true;$('aInfo').textContent='Saving...';
  try{var r=await gs('saveAppt',[J.row,J.ts,iso,dur,st.getTime()]);if(J===j0){J.appt=r.start;J.dur=r.dur;renderAppt();qMsgAuto();if(J.est&&J.est.status!=='signed')estMake()}}
  catch(e){$('aInfo').textContent=errText(e)}b.disabled=false});
$('aClear').addEventListener('click',async function(){var j0=J;try{await gs('saveAppt',[J.row,J.ts,'',jobMin(J),0]);if(J===j0){J.appt='';J.dur='';renderAppt();qMsgAuto()}}catch(e){$('aInfo').textContent=errText(e)}});
/* ---------- schedule view ---------- */
var SDAY=new Date(),PARTS_ALL=null;
function dayKey(d){return isoLocal(d).slice(0,10)}
function schedOpen(){show('sched');PARTS_ALL=null;renderSched()}
async function renderSched(){var dk=dayKey(SDAY),today=dayKey(new Date());
  var ai=apptInfo(dk+'T12:00');$('sDay').textContent=(dk===today?'Today, ':'')+ai.day;$('sPick').value=dk;
  var appts=JOBS.filter(function(j){return j.appt&&String(j.appt).slice(0,10)===dk}).sort(function(a,b){return String(a.appt)<String(b.appt)?-1:1});
  var box=$('sList');box.innerHTML='';
  if(!appts.length)box.appendChild(el('p','emp','No appointments this day.'));
  appts.forEach(function(j){var d=apptDate(j.appt),e=new Date(d.getTime()+(Number(j.dur)||60)*60000),c=clashes(j,d,Number(j.dur)||60);
    var card=el('button','card sjob');card.type='button';
    var l1=el('div','l1');l1.appendChild(el('span','cn',fmtTime(d)+' \u2013 '+fmtTime(e)));l1.appendChild(el('span','chip st-'+stage(j),STAGES[stage(j)][0]));card.appendChild(l1);
    card.appendChild(el('small','cv',j.name+'  \u00b7  '+ymm(j)));if(j.loc)card.appendChild(el('small','cw',j.loc));
    card.appendChild(el('small','',parseSvc(j.svc).map(function(l){return l.n}).join(', ')));
    if(c.length)card.appendChild(el('small','clash','Overlaps with '+c.map(function(o){return o.name}).join(', ')));
    card.addEventListener('click',function(){openJob(j)});box.appendChild(card);
    if(j.loc){var dr=el('a','btn sdir','Directions to '+j.loc);dr.href=mapsUrl(j.loc);dr.target='_blank';dr.rel='noopener';box.appendChild(dr)}});
  var stops=appts.map(function(j){return j.loc}).filter(Boolean);
  $('sRoute').hidden=!stops.length;
  if(stops.length){var dest=stops[stops.length-1],way=stops.slice(0,-1);$('sRoute').href='https://www.google.com/maps/dir/?api=1&travelmode=driving&destination='+encodeURIComponent(dest)+(way.length?'&waypoints='+encodeURIComponent(way.join('|')):'')}
  var req=JOBS.filter(function(j){var r=reqDate(j);return !j.appt&&!j.done&&r&&dayKey(r)===dk});var rb=$('sReq');rb.innerHTML='';
  if(!req.length)rb.appendChild(el('p','hint','None.'));
  req.forEach(function(j){var r=reqDate(j),card=el('button','card');card.type='button';var l1=el('div','l1');l1.appendChild(el('span','cn',j.name));l1.appendChild(el('span','chip st-new','Asked '+fmtTime(r)));card.appendChild(l1);
    card.appendChild(el('small','cv',ymm(j)));card.appendChild(el('small','cx','Tap to set the time'));card.addEventListener('click',function(){openJob(j)});rb.appendChild(card)});
  await renderPickup(appts)}
async function renderPickup(appts){var box=$('sParts'),note=$('sPartsNote');box.innerHTML='';note.textContent='';
  var open=appts.filter(function(j){return !(j.paid!==''&&j.paid!=null)});
  if(!open.length){note.textContent='Nothing to pick up for this day.';return}
  if(!PARTS_ALL){note.textContent='Loading parts...';try{PARTS_ALL=await gs('getAllParts',[])}catch(e){note.textContent=errText(e);return}}
  var groups={},missing=[];
  open.forEach(function(j){var raw=PARTS_ALL[j.ts],x=null;try{x=raw?JSON.parse(raw):null}catch(e){}
    var list=x&&x.list;if(!list||!list.length){missing.push(j);return}
    list.forEach(function(it,i){if(/^\s*$/.test(it.n||''))return;var st=(it.st||'').trim()||'Store not picked yet';(groups[st]=groups[st]||[]).push({j:j,it:it,key:'gd_got_'+j.ts+'_'+i})})});
  note.textContent=missing.length?'No parts list yet for '+missing.map(function(j){return j.name}).join(', ')+'. Open their Parts tab once and it shows here.':'Grouped by store. Tick items off as you grab them.';
  Object.keys(groups).sort(function(a,b){return a==='Store not picked yet'?1:b==='Store not picked yet'?-1:a.localeCompare(b)}).forEach(function(st){
    var g=el('div','panel store');var h=el('div','sth');var sa=(groups[st].filter(function(p){return p.it.sa})[0]||{it:{}}).it.sa||storeAddr(st);
    var hn=el('div','');hn.appendChild(el('b','',st));if(sa)hn.appendChild(el('small','sta',sa));h.appendChild(hn);
    if(st!=='Store not picked yet'){var a=el('a','btn','Directions');a.href=sa?mapsUrl(sa):'https://www.google.com/maps/search/?api=1&query='+encodeURIComponent(st+(/auto|parts|walmart|napa/i.test(st)?'':' auto parts')+' near me');a.target='_blank';a.rel='noopener';h.appendChild(a)}
    g.appendChild(h);var tot=0;
    groups[st].forEach(function(p){var row=el('label','got');var cb=document.createElement('input');cb.type='checkbox';try{cb.checked=localStorage.getItem(p.key)==='1'}catch(e){}
      cb.addEventListener('change',function(){try{localStorage.setItem(p.key,cb.checked?'1':'0')}catch(e){}row.classList.toggle('on',cb.checked)});row.classList.toggle('on',cb.checked);
      var t=el('span','gt');t.appendChild(el('b','',p.it.n));t.appendChild(el('small','','#'+(p.j.jobNo||'')+' '+p.j.name+(p.it.pn?'  \u00b7  part '+p.it.pn:'')));
      row.appendChild(cb);row.appendChild(t);var pr=pNum(p.it.pr);if(pr!=null){tot+=pr;row.appendChild(el('span','gp',money(pr)))}g.appendChild(row)});
    if(tot)g.appendChild(el('div','sumt','<span>Before tax</span>')).innerHTML='<span>Before tax</span><span>'+money(Math.round(tot*100)/100)+'</span>';
    box.appendChild(g)})}
$('nSched').addEventListener('click',function(){SDAY=new Date();schedOpen()});
$('sPrev').addEventListener('click',function(){SDAY=new Date(SDAY.getTime()-864e5);renderSched()});
$('sNext').addEventListener('click',function(){SDAY=new Date(SDAY.getTime()+864e5);renderSched()});
$('sToday').addEventListener('click',function(){SDAY=new Date();renderSched()});
$('sPick').addEventListener('change',function(){if(this.value){var p=this.value.split('-');SDAY=new Date(+p[0],+p[1]-1,+p[2]);renderSched()}});

/* ---------- quote builder ---------- */
var PRICES=[],Q={lines:[]},QSAVED=false,QREADY=false,qT=null,qBusy=false,qDirty=false;
/* Optional (recommended) lines: the customer ticks them on the estimate. They count in the total only once approved. */
function hasH(l){return l.h!==''&&l.h!=null&&!isNaN(Number(l.h))&&(Number(l.h)>0||(!!l.opt&&Number(l.h)===0))}
function optOk(l){var e=J&&J.est;return !!(e&&e.status==='signed'&&Array.isArray(e.approved)&&e.approved.indexOf(cleanN(l.n))>=0)}
function qOn(l){return !l.opt||optOk(l)}
function pkgItems(str){return String(str||'').split(/[;\n]+/).map(function(x){x=x.trim();if(!x)return null;
  var m=x.match(/^(.*?)\s*\(?\+\s*(\d+(?:\.\d+)?)\s*(?:hrs?|hours?)?\)?\s*(?::\s*(.*))?$/i);
  if(m&&m[1].trim())return {n:m[1].trim(),h:'',why:(m[3]||'').trim()};var c=x.indexOf(':');return {n:(c>0?x.slice(0,c):x).trim(),h:'',why:c>0?x.slice(c+1).trim():''}}).filter(function(x){return x&&x.n})}
function sameJob(a,b){var t=toks(a),u=toks(b);return t.length&&u.length&&(t.every(function(w){return u.indexOf(w)>=0})||u.every(function(w){return t.indexOf(w)>=0}))}
function qKeep(){return Q.lines.filter(function(l){return String(l.n).trim()||l.p!==''}).map(function(l){var o={n:String(l.n).trim(),p:l.p===''?'':Number(l.p),f:false};if(hasH(l))o.h=Number(l.h);if(Number(l.pc)>0)o.pc=Number(l.pc);if(Array.isArray(l.parts))o.parts=l.parts.map(partKeep);if(l.lg&&!l.lg.pending)o.lg={h:Number(l.lg.h)||0,v:String(l.lg.v||'')};if(l.opt){o.opt=1;if(l.why)o.why=String(l.why).slice(0,200)}if(l.man)o.man=1;if(l.xp)o.xp=1;return o})}
/* ---------- labor pricing: price = labor hours x rate + parts cost (with tax). The customer only sees the line price. ---------- */
function laborRate(){var r=Number(CFG.rate);return r>0?r:120}
function r2(x){return Math.round(x*100)/100}
/* Card fees built into the price: auto-priced lines are raised so the Square fee comes out of the extra, then rounded up to a whole dollar.
   Only quotes started after this change (Q.fi) are priced this way, so a quote a customer already has never moves. */
var FEE_IN=3.3;
function feeUp(x){x=Number(x)||0;return x>0?Math.ceil(r2(x/(1-FEE_IN/100))):0}
function qPrice(x){return Q.fi?feeUp(x):r2(x)}
/* ---------- parts live on each quote line (l.parts) and each recommendation (r.pts) ---------- */
var OIL_RE=/oil\s*(change|service)|lube|(synthetic|conventional|blend)\b.*\boil|\boil\b.*(synthetic|conventional|blend)|oil (and|&) filter/i;
function oilType(n){var s=String(n||'').toLowerCase();return /synthetic/.test(s)&&!/conventional/.test(s)?'synthetic':/conventional/.test(s)?'conventional':/blend/.test(s)?'blend':''}
/* A new line starts with one part named like the job; an oil change starts with oil, filter and drain plug gasket; labor-only lines start with none. */
function seedParts(n){n=cleanN(n);var s=n.toLowerCase().trim();if(!s)return null;
  if(OIL_RE.test(s))return [{n:'Oil',oil:1},{n:'Oil filter'},{n:'Drain plug gasket'}];
  var pm=n.match(/^\s*parts?\s*:\s*(.*)$/i);if(pm)return pm[1].trim()?[{n:pm[1].trim()}]:null;
  if(/\b(labor|fee|distance|rotation|inspection|diagnos\w*|discount|tax|alignment)\b/.test(s))return [];
  return [{n:n.trim()}]}
function ensureParts(l){if(!l||Array.isArray(l.parts)||l.xp)return;var p=seedParts(l.n);if(p)l.parts=p}
function ensureRecParts(r){if(!r||Array.isArray(r.pts))return;r.pts=r.refer?[]:Array.isArray(r.parts)&&r.parts.length?r.parts.map(function(x){return {n:x[1]}}):[{n:String(r.n||'').trim()}]}
function partCost(p){if(p.oil){var b=oilBuy(p);return b?b.cost:null}return pNum(p.pr)}
function partsCostOf(a){var t=0;(a||[]).forEach(function(p){var c=partCost(p);if(c!==null)t+=c});return r2(t*(1+curTax()/100))}
function hasOil(a){return (a||[]).some(function(p){return p.oil})}
function partName(p,owner){return p.oil?oilName(oilType(owner)):(String(p.n||'').trim()||'Part')}
function partKeep(p){var o={};['n','pr','st','pn','sa','p5','p1'].forEach(function(k){if(p[k]!=null&&String(p[k]).trim()!=='')o[k]=String(p[k]).trim()});if(p.saAuto&&o.sa)o.saAuto=1;if(p.got)o.got=1;if(p.oil)o.oil=1;return o}
function estLocked(){return !!(J&&J.est&&J.est.status==='signed')}
/* Line price = labor hours x rate + that line's parts (with tax), card fee built in. A price you type (l.man) is left alone. */
function qReprice(){if(!J||estLocked())return false;var ch=false,rate=laborRate();
  Q.lines.forEach(function(l){ensureParts(l);if(l.man||l.xp)return;if(hasOil(l.parts)&&!XREADY)return;
    var pc=partsCostOf(l.parts);if(!hasH(l)&&!(pc>0))return;var p=qPrice((hasH(l)?Number(l.h):0)*rate+pc);
    if(l.pc!==pc||l.p!==p){l.pc=pc;l.p=p;ch=true}});
  return ch}
function qRepriceSave(){if(qReprice()){qDraw();if(XREADY)qAuto()}}
function qAuto(){qDirty=true;clearTimeout(qT);qT=setTimeout(qFlush,1000);$('jMsg').textContent='Saving...';xSyncSoon()}
/* The parts list follows the quote (and approved recommendations): when they change, redraw it and save the new list. */
var xsT=null;function xSyncSoon(){clearTimeout(xsT);xsT=setTimeout(xSync,700)}
function xSync(){if(typeof XREADY==='undefined'||!XREADY||!J)return;var snap=xSnapshot();
  if(JSON.stringify(snap)===JSON.stringify(X.list||[]))return;if(!$('tx').hidden)xDraw();xAuto()}
async function qFlush(){
  clearTimeout(qT);if(!J||!qDirty)return;if(qBusy)return;
  qDirty=false;qBusy=true;var j0=J,keep=qKeep();
  try{var q={lines:keep};if(Q.fi)q.fi=1;if(Q.alt&&Q.alt.length)q.alt=Q.alt;var r=await gs('saveQuote',[j0.row,j0.ts,JSON.stringify(q)]);
    if(r&&J===j0){Object.assign(J,r);QSAVED=true;$('jMsg').textContent='Quote saved. Total '+money(qCust())+'.';estMake()}}
  catch(e){if(J===j0)$('jMsg').textContent='Could not save the quote: '+errText(e)}
  qBusy=false;if(qDirty)qFlush()}
document.addEventListener('visibilitychange',function(){if(document.hidden){qFlush();if(typeof pT!=='undefined'&&pT)payFlush()}});
function num(x){x=Number(x);return isNaN(x)?0:x}
function qTotal(){return Q.lines.reduce(function(a,l){return qOn(l)?a+num(l.p)*(l.q?num(l.q):1):a},0)}
function qOptSum(){return r2(Q.lines.reduce(function(a,l){return l.opt&&!optOk(l)?a+num(l.p)*(l.q?num(l.q):1):a},0))}
/* Sales tax shown under the prices (Florida taxes the whole repair charge when parts are furnished). The $1.50 battery fee is not taxed. */
function bTax(){var v=Number(CFG.btax);return v>0?v:0}
function qTax(){var b=bTax();if(!b)return 0;var s=0;Q.lines.forEach(function(l){if(!qOn(l))return;var q=l.q?num(l.q):1,p=num(l.p);if(/batter/i.test(l.n)&&!/terminal/i.test(l.n)&&p>1.5)p-=1.5;if(p>0)s+=r2(p*q)});return Math.round(r2(s)*b)/100}
function qCust(){return r2(qTotal()+qTax())}
function taxIn(a){var b=bTax();a=num(a);return b?Math.round(a*b/(100+b)*100)/100:0}
function parseSvc(svc){
  /* Names only. Menu prices from the form are dropped; the price is whatever you type on the quote. */
  var out=[],s=String(svc||''),re=/\s*([^$]*?)\s+-\s+(?:(?:From|Starting at|Starts at)\s+)?\$(\d+(?:\.\d+)?)\s*(?:,\s*|$)/gi,m,last=0;
  while((m=re.exec(s))!==null){var n=m[1].replace(/\s+/g,' ').trim();if(n)out.push({n:n,p:'',f:false});last=re.lastIndex;if(m[0]==='')re.lastIndex++}
  var rest=s.slice(last).trim();
  if(rest){rest.split(/,\s*/).forEach(function(x){x=x.trim();if(x)out.push({n:x,p:'',f:false})})}
  return out}
function prettyWhen(w){var s=J;J={when:w};var i=whenInfo();J=s;return i?i.day+', '+i.time:String(w||'')}
function whenInfo(){var m=String(J.when||'').match(/(\d+)\/(\d+)\/(\d{4})[ ,]+(\d+):(\d+)/);if(!m)return null;
  var d=new Date(+m[3],+m[1]-1,+m[2],+m[4],+m[5]);if(isNaN(d))return null;
  var days=['Sun','Mon','Tue','Wed','Thu','Fri','Sat'],mons=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
  var h=d.getHours(),ap=h>=12?'PM':'AM',h12=h%12||12,mm=('0'+d.getMinutes()).slice(-2);
  return {dow:d.getDay(),day:days[d.getDay()]+' '+mons[d.getMonth()]+' '+d.getDate(),time:h12+':'+mm+' '+ap,ok:true}}
function cleanN(n){return String(n==null?'':n).replace(/\s+-\s+(?:(?:From|Starting at|Starts at)\s+)?\$\d+(?:\.\d+)?\s*$/i,'').replace(/\s+/g,' ').trim()}
function hasOwn(){return /^\s*y/i.test(String(J&&J.own||''))}
function quoteText(){
  var w=whenInfo(),ap=J.appt?apptInfo(J.appt):null,u=J.est&&J.est.url;
  var sched=ap?'You\u2019re scheduled for '+ap.day+' at '+ap.time+'.':(altLine()||(w?'You asked for '+w.day+' at '+w.time+'. Does that still work?':'What day and time work for you?'));
  var names=Q.lines.filter(function(l){return String(l.n).trim()&&!l.opt}).map(function(l){return '- '+cleanN(l.n)}).join('\n'),opts=Q.lines.filter(function(l){return String(l.n).trim()&&l.opt}).map(function(l){return cleanN(l.n)});
  if(opts.length)names+=(u?'':'\nRecommended while I\u2019m in there (your choice): '+opts.join(', '));
  return 'Hi '+first(J.name)+', it\u2019s Dane with Great Dane Auto Care. Your estimate'+(ymm(J)?' for the '+ymm(J):'')+' is ready'+(u?'.':':\n'+(names||'(add your quote lines)'))+'\n'+sched+(u&&opts.length?'\nI also listed a few things worth doing while I\u2019m in there. They\u2019re included, but optional. Just uncheck any you don\u2019t want.':'')+(hasOwn()?'\nSince you\u2019re supplying the parts, there\u2019s no guarantee on this job (parts or labor). The estimate explains it.':'')+(u?'\nReview and sign: '+u:'')+(u&&depDue()?'\nThe parts on this one run over $200, so after you sign the page asks for a parts deposit. It comes off your final bill.':'')}
/* ---------- other times to offer when the customer's time doesn't work ---------- */
/* Q.alt holds up to two times ('2026-12-09T10:00'); they are saved with the quote, so they are there when the customer replies. */
function altList(){return (Q.alt||[]).map(apptInfo).filter(Boolean)}
function altLine(){var L=altList();if(!L.length)return '';var w=whenInfo(),s=L.map(function(a){return a.day+' at '+a.time});
  return (w?'I’m not able to make '+w.day+' at '+w.time+', but I have ':'I have ')+(s.length>1?s[0]+' or '+s[1]:s[0])+' open. '+(s.length>1?'Do either of those work for you?':'Does that work for you?')}
function altText(){return 'Hi '+first(J.name)+', it’s Dane with Great Dane Auto Care. Thanks for booking. '+(altLine()||'[pick other times on the Quote tab]')}
function altRead(){Q.alt=[0,1].map(function(i){var d=$('alt'+i+'d').value,tm=$('alt'+i+'t').value;return d&&tm?d+'T'+tm:''});if(!Q.alt[0]&&!Q.alt[1])Q.alt=[]}
function altDraw(fill){if(!J)return;var a=Q.alt||[];
  if(fill){[0,1].forEach(function(i){var d=apptDate(a[i]);$('alt'+i+'d').value=d?isoLocal(d).slice(0,10):'';$('alt'+i+'t').value=d?isoLocal(d).slice(11,16):''});$('altF').hidden=!altList().length}
  [0,1].forEach(function(i){var w=$('alt'+i+'w'),d=apptDate(a[i]);w.textContent='';w.className='awarn';$('alt'+i+'u').disabled=!d;if(!d)return;
    var c=clashes(J,d,jobMin(J));if(c.length){w.className='awarn bad';w.textContent='Overlaps with '+c.map(function(o){return o.name+' at '+apptInfo(o.appt).time}).join(', ')+' (including drive time).'}
    else{w.className='awarn ok';w.textContent='Open.'}});
  var has=altList().length>0;$('altSms').hidden=!has;$('altClr').hidden=!has&&!$('alt0d').value&&!$('alt1d').value;
  if(has)$('altSms').href=sms(J.phone,altText());
  $('altHint').textContent=J.appt?'An appointment is set, so the quote text says that time instead.':'The quote text offers these times too. When they pick one, tap Book this time.';
  $('altTog').setAttribute('aria-expanded',String(!$('altF').hidden))}
function altChange(){altRead();altDraw();qMsgAuto();qAuto()}
['alt0d','alt0t','alt1d','alt1t'].forEach(function(i){$(i).addEventListener('change',altChange)});
$('altTog').addEventListener('click',function(){$('altF').hidden=!$('altF').hidden;altDraw();if(!$('altF').hidden)$('alt0d').focus()});
$('altClr').addEventListener('click',function(){Q.alt=[];altDraw(true);$('altF').hidden=false;qMsgAuto();qAuto()});
[0,1].forEach(function(i){$('alt'+i+'u').addEventListener('click',function(){var d=apptDate((Q.alt||[])[i]);if(!d)return;
  $('aDate').value=isoLocal(d).slice(0,10);$('aTime').value=isoLocal(d).slice(11,16);apptCheck();$('aSave').click();
  Q.alt=[];altDraw(true);qAuto()})});
/* ---------- Florida estimate (customer signs on their phone) ---------- */
/* In the installed app a link to the estimate page would take over the window with no way back, so it opens in a viewer with Close. */
var STANDALONE=(window.matchMedia&&matchMedia('(display-mode: standalone)').matches)||navigator.standalone===true;
function viewPage(url,title){var o=document.createElement('div');o.className='pv';o.setAttribute('role','dialog');o.setAttribute('aria-label',title);
  o.innerHTML='<div class="pvbar"><b></b><button type="button" class="btn pri">Close</button></div><iframe title=""></iframe>';
  o.querySelector('b').textContent=title;o.querySelector('iframe').title=title;o.querySelector('iframe').src=url;
  function close(){o.remove();document.removeEventListener('keydown',esc)}function esc(e){if(e.key==='Escape')close()}
  o.querySelector('button').addEventListener('click',close);document.addEventListener('keydown',esc);document.body.appendChild(o)}
document.addEventListener('click',function(e){var a=e.target.closest&&e.target.closest('#qEstL');if(!a||!STANDALONE||!a.href)return;e.preventDefault();viewPage(a.href,'Customer estimate')});
var estBusy=false;
async function estMake(){if(!J||estBusy)return;var j0=J;if(!(qTotal()>0)){estDraw();return}estBusy=true;
  try{var r=await gs('makeEstimate',[j0.row,j0.ts]);if(r){var keep=r.status==='signed'&&j0.est?j0.est:{};j0.est=Object.assign({},keep,r);if(r.status!=='signed'){delete j0.est.at;delete j0.est.choice;delete j0.est.name}}}
  catch(e){if(J===j0)$('qEstS').textContent='Could not make the estimate link: '+errText(e)}
  estBusy=false;if(J===j0){estDraw();qMsgAuto()}}
function estDraw(){var e=J&&J.est,s=$('qEstS'),a=$('qEstL');$('qEst').classList.toggle('ok',!!(e&&e.status==='signed'));
  if(!e||!e.url){a.hidden=true;s.textContent=qTotal()>0?'Estimate: making the signing link...':'Estimate: add prices to make the signing link.';return}
  a.hidden=false;a.href=e.url;
  if(e.status==='signed'){var c=e.choice==='A'?'asked for a written estimate':e.choice==='B'?'set a not-to-exceed limit':e.choice==='C'?'declined a written estimate':'';
    s.textContent='\u2713 Estimate signed by '+(e.name||'the customer')+(e.at?' on '+new Date(e.at).toLocaleString('en-US',{month:'short',day:'numeric',hour:'numeric',minute:'2-digit'}):'')+(c?' ('+c+')':'')+'.'}
  if(e.status==='signed'&&depDue())s.textContent+=depPaid()?' Parts deposit paid: '+money(depPaid())+'.':' Parts deposit of '+money(depDue())+' not paid yet.';
  if(e.status!=='signed')s.textContent=e.status==='changed'?'Quote changed after signing. The customer needs to sign again. The link in the quote text stays the same.':'Estimate link is in the quote text. Not signed yet.'}
function qMsgAuto(){if(!$('qMsg').dataset.edited){$('qMsg').value=quoteText()}$('qSms').href=sms(J.phone,$('qMsg').value)}
function qDraw(){
  Q.lines.forEach(function(l){var c=cleanN(l.n);if(c!==l.n&&c)l.n=c});
  $('qLab').hidden=!hasOwn();$('qOwnNote').hidden=!hasOwn();
  var box=$('qLines');box.innerHTML='';
  Q.lines.forEach(function(l,i){
    var r=el('div','qline'),n=el('input'),p=el('input'),x=el('button','qx','\u00d7'),pe=null;
    n.type='text';n.value=l.n;n.placeholder='Job (e.g. Water pump)';n.setAttribute('aria-label','Line '+(i+1)+' description');
    p.type='number';p.inputMode='decimal';p.value=l.p===''||l.p==null?'':l.p;p.placeholder='$';p.setAttribute('aria-label','Line '+(i+1)+' price');
    x.type='button';x.setAttribute('aria-label','Remove line '+(i+1));
    n.addEventListener('input',function(){var old=cleanN(l.n).trim();l.n=n.value;if(Array.isArray(l.parts)&&l.parts.length===1&&!l.parts[0].oil&&String(l.parts[0].n||'').trim()===old){l.parts[0].n=cleanN(n.value).trim();if(pe)pe.redraw()}qTouch(true);qAuto()});
    n.addEventListener('change',function(){if(!Array.isArray(l.parts)){ensureParts(l);qReprice();qDraw();qAuto()}});
    p.addEventListener('input',function(){l.p=p.value===''?'':Number(p.value);l.f=false;l.man=1;qTouch(true);qAuto()});
    x.addEventListener('click',function(){Q.lines.splice(i,1);qDraw();qAuto()});
    r.appendChild(n);r.appendChild(p);r.appendChild(x);
    if(l.xp){if(l.man){var sm=el('small','','You typed this price. ');var ub=el('button','lnk','Use parts cost');ub.type='button';ub.addEventListener('click',function(){delete l.man;qReprice();qDraw();qAuto()});sm.appendChild(ub);r.appendChild(sm)}
      else r.appendChild(el('small','','Extra parts from the Parts tab, at cost.'))}
    else{var hr=qHrRow(l,i,p);r.appendChild(hr);ensureParts(l);
      pe=partsEditor(function(c){if(c&&!l.parts)l.parts=[];return l.parts||[]},function(nameOnly){if(!nameOnly&&qReprice()){p.value=l.p===''||l.p==null?'':l.p}if(hr.say)hr.say();qTouch(true);qAuto()},function(){return l.n},estLocked());
      r.appendChild(pe);r.appendChild(qOptRow(l,i))}
    if(l.p===''||l.p==null)r.appendChild(el('small','','No price yet. Type one in.'));
    box.appendChild(r)});
  qTouch(true)}
/* Labor time on a quote line: type the hours and the price becomes hours x rate + parts. Can be saved to the price list as the time for that job. */
/* Parts editor used under each quote line and each recommendation: name, price before tax, remove, add. */
function partsEditor(get,changed,owner,locked){var w=el('div','qparts');
  function draw(){w.innerHTML='';var a=get(false),hd=el('div','qph');hd.appendChild(el('span','',a.length?'Parts (price before tax)':'No parts'));
    var ad=el('button','lnk','+ Add part');ad.type='button';ad.disabled=!!locked;
    ad.addEventListener('click',function(){get(true).push({n:''});draw();changed();var ins=w.querySelectorAll('.qpt input[type=text]'),f=ins[ins.length-1];if(f)f.focus()});
    hd.appendChild(ad);w.appendChild(hd);
    a.forEach(function(pt,k){var r=el('div','qpt'),x=el('button','qx','\u00d7'),nm,pr;
      if(pt.oil){nm=el('span','qpo',partName(pt,owner()));var c=partCost(pt);pr=el('span','qpo qpr',c!==null?money(c):'Price it on the Parts tab')}
      else{nm=document.createElement('input');nm.type='text';nm.value=pt.n||'';nm.placeholder='Part name';nm.setAttribute('aria-label','Part name');nm.disabled=!!locked;
        nm.addEventListener('input',function(){pt.n=nm.value;changed(true)});
        pr=document.createElement('input');pr.type='number';pr.inputMode='decimal';pr.step='0.01';pr.placeholder='$';pr.value=pt.pr==null?'':pt.pr;pr.disabled=!!locked;pr.setAttribute('aria-label',(pt.n||'Part')+' price');
        pr.addEventListener('input',function(){pt.pr=pr.value;changed()})}
      x.type='button';x.disabled=!!locked;x.setAttribute('aria-label','Remove part '+(pt.n||''));x.addEventListener('click',function(){get(true).splice(k,1);draw();changed()});
      r.appendChild(nm);r.appendChild(pr);r.appendChild(x);w.appendChild(r)})}
  draw();w.redraw=draw;return w}
function qOptRow(l,i){var w=el('label','qopt'),c=document.createElement('input'),e=J&&J.est,sg=e&&e.status==='signed';
  c.type='checkbox';c.checked=!!l.opt;w.appendChild(c);
  var t=l.opt?(sg?(optOk(l)?'Recommended: customer approved':'Recommended: customer declined'):'Recommended: customer can skip it on the estimate'):'Mark as recommended (customer can skip)';
  w.appendChild(el('span','',t));if(l.opt&&l.why)w.appendChild(el('small','',l.why));
  c.addEventListener('change',function(){if(c.checked){l.opt=1}else{delete l.opt;delete l.why;if(Number(l.h)===0&&l.h!==''){delete l.h;delete l.pc}}qReprice();qDraw();qAuto()});
  return w}
function qHrRow(l,i,p){var w=el('div','qhr'),hi=el('input'),u=el('span','','hr'),sum=el('span','qhs');
  hi.type='number';hi.inputMode='decimal';hi.step='0.1';hi.min='0';hi.value=hasH(l)?l.h:'';hi.placeholder='Labor';hi.setAttribute('aria-label','Line '+(i+1)+' labor hours');
  hi.disabled=estLocked();
  function say(){var lk=estLocked()?' Locked: estimate is signed.':'';
    if(hasH(l)&&l.man){sum.textContent='You typed the price. ';var ub=el('button','lnk','Use labor + parts');ub.type='button';ub.addEventListener('click',function(){delete l.man;qReprice();qDraw();qAuto()});sum.appendChild(ub);return}
    if(hasH(l)){var pr=Number(l.pc)>0;sum.textContent='x '+money(laborRate())+' = '+money(r2(l.h*laborRate()))+(pr?' + parts '+money(l.pc)+' with tax':' + parts below')+'.'+lk;return}
    sum.textContent=estLocked()?lk.trim():l.opt?'Type the extra hours (0 if the labor overlaps the main job).':'Type the labor hours, or type a price above.'}
  hi.addEventListener('input',function(){if(estLocked()){hi.value=hasH(l)?l.h:'';hi.disabled=true;say();return}var v=Number(hi.value);
    if(hi.value!==''&&(v>0||(l.opt&&v===0))){l.h=r2(v);delete l.man;qReprice();p.value=l.p===''||l.p==null?'':l.p}else{delete l.h;delete l.pc}
    say();qTouch(true);qAuto()});
  w.appendChild(hi);w.appendChild(u);w.appendChild(sum);say();w.say=say;
  if(CFG.lg&&!estLocked()){var gb=el('button','lnk qg','ARI guide'),gr=el('div','qgr');gb.type='button';gr.hidden=true;
    if(l.lg&&l.lg.h>0&&Number(l.h)===Number(l.lg.h)){gr.hidden=false;gr.appendChild(el('small','','Hours from the ARI guide'+(l.lg.v?' for '+l.lg.v:'')+'. Type over them if your time is different.'))}
    if(l.lg&&l.lg.pending){gr.hidden=false;gr.textContent='Looking up the ARI labor time...'}
    gb.addEventListener('click',function(){lgLookup(l,false)});w.appendChild(gb);w.appendChild(gr);
    if(lgAuto(l))lgLookup(l,true)}
  return w}
/* ARI Labor Guides: when a job line gets a name and has no hours, look up the labor time once and fill it in. */
function lgAuto(l){var n=cleanN(l.n).trim();return !!(CFG.lg&&n&&!l.lg&&!l.opt&&!l.man&&!l.xp&&!hasH(l)&&!/\b(fee|distance|discount|tax|labor|diagnos\w*|inspection)\b/i.test(n))}
async function lgLookup(l,auto){var n=cleanN(l.n).trim(),j0=J;if(!n){$('jMsg').textContent='Name the job first.';return}
  l.lg={pending:1};if(!auto)qDraw();
  try{var r=await gs('laborLookup',[j0.row,j0.ts,{job:n,miles:XREADY&&X?X.odo:''}]);if(J!==j0)return;
    if(r.hours>0){l.lg={h:r.hours,v:r.veh||''};
      var was=hasH(l)?Number(l.h):null;l.h=r.hours;delete l.man;qReprice();qAuto();
      $('jMsg').textContent='ARI guide: '+r.hours+' hr for '+n+(was!==null&&was!==r.hours?' (was '+was+' hr)':'')+(l.opt?'. That is the full job time; with the main job apart it is often less.':'.')}
    else{l.lg={h:0};$('jMsg').textContent='ARI gave no labor time for "'+n+'". Type the hours, or try a clearer job name and tap ARI guide.'}}
  catch(e){l.lg={h:0};if(J===j0)$('jMsg').textContent='ARI lookup: '+errText(e)}
  if(J===j0)qDraw()}
function qTouch(noRedraw){
  $('qTot').textContent=money(qCust())||'$0';var os=qOptSum();$('qOptRow').hidden=!(os>0);$('qOpt').textContent='+'+money(os);$('qTaxRow').hidden=!bTax();$('qTaxL').textContent='Sales tax ('+bTax()+'%)';$('qTax').textContent=money(qTax())||'$0';
  var miss=Q.lines.some(function(l){return l.p===''||l.p==null});
  var sv=J.override!==''&&J.override!=null&&Number(J.override)!==qTotal();
  $('qHint').textContent=(miss?'Some lines have no price. They will not show in the text. ':'')+(QSAVED&&sv?'Unsaved changes. Saved total is '+money(J.override)+'.':(!QSAVED&&J.override!==''&&J.override!=null?'Saved total on the sheet is '+money(J.override)+'. Save to replace it with these lines.':''));
  profit();qMsgAuto();payFill()}
/* Square fees (edit here if Square changes them): percent of the amount plus a flat fee per payment */
var FEES={online:{p:3.3,f:0.30,n:'Square fee (pay link)'},card:{p:2.6,f:0.15,n:'Square fee (tap, dip or swipe)'},cash:{p:0,f:0,n:'Square fee (cash)'}};
function payMethod(){return (typeof X==='object'&&X&&FEES[X.pm])?X.pm:'online'}
function feeFor(a,m){a=Number(a)||0;var r=FEES[m]||FEES.online;return a>0&&(r.p||r.f)?Math.round((a*r.p/100+r.f)*100)/100:0}
function profit(){var c=$('qCost').value,t=qTotal(),m=payMethod(),fe=feeFor(qCust(),m);
  $('qProf').textContent=t>0?(money(t-num(c)-fe)||'$0')+(c===''?' (no parts cost entered)':''):'';$('qProf').classList.toggle('mute',c==='');payProfit()}
function payProfit(){var a=$('pAmt').value,c=$('pParts').value,m=payMethod(),fe=feeFor(a,m);if($('pMethod').value!==m)$('pMethod').value=m;
  $('pFee').textContent=a===''?'':(fe?'-'+money(fe):'$0');
  $('pProf').textContent=a===''?'':(money(num(a)-taxIn(a)-num(c)-fe)||'$0')+(c===''?' (no parts cost entered)':'');$('pProf').classList.toggle('mute',c===''||a==='')}
$('pMethod').addEventListener('change',function(){X.pm=this.value;xAuto();profit();invDraw();autoInv()});
function billSent(){return M.log.some(function(e){return e.s==='Bill'})}
function sentWhen(f){var e=M.log.filter(function(x){return x.k==='sent'&&f(x)}).pop();return e?mFmt(e.t):''}
function reviewSent(){return sentWhen(function(e){return e.s==='Review request'||(CFG.review&&String(e.x).indexOf(CFG.review)>=0)})}
function billWhen(){return sentWhen(function(e){return e.s==='Bill'||/your total (for (this|today)|is \$)/i.test(String(e.x))})}
function payVis(){$('pRev').hidden=!billSent();if(typeof renderNext==='function')renderNext()}
function recApproved(){return J&&J.rest&&J.rest.status==='signed'?Number(J.rest.total)||0:0}
function payFill(){var p=$('pAmt');if(!J||p.dataset.man)return;var t=r2(qCust()+recApproved());if(t>0){p.value=String(Math.round(t*100)/100)}payLinks();payProfit();if($('pPaid').checked&&typeof payAuto==='function'&&p.dataset.sync)payAuto();p.dataset.sync='1'}
function qPickFill(){
  var s=$('qPick');s.innerHTML='';var o=el('option','','Add from price list...');o.value='';s.appendChild(o);
  PRICES.forEach(function(p,i){var o=el('option','',p.n+(p.p!==''&&p.p!=null?' - '+money(p.p):''));o.value=String(i);s.appendChild(o)})}
/* full address: looked up from what the customer typed (server caches it) */
function addrDraw(){var j=J;if(!j)return;$('qAddrBox').hidden=!j.loc;$('qAddrF').hidden=true;$('qAddrEd').hidden=false;
  $('qAddr').textContent=j.loc||'';$('aMap').href=mapsUrl(j.loc);$('aMap').hidden=!j.loc;
  var h=$('qAddrIn'),t=j.locGuess?'Not sure of the full address. Best match: '+j.locGuess:j.locIn?'They wrote: '+j.locIn:'';h.textContent=t;h.hidden=!t;$('qAddrG').hidden=!j.locGuess}
async function addrSave(full){var j0=J,typed=J.locIn||J.loc;$('jMsg').textContent='Saving address...';
  try{var r=await gs('saveAddr',[typed,full]);[j0].concat(JOBS.filter(function(x){return x.ts===j0.ts&&x!==j0})).forEach(function(x){x.loc=r.loc;x.locIn=r.locIn;x.locGuess=''});
    $('jMsg').textContent='Address saved.';if(J===j0){addrDraw();qMsgAuto()}}catch(e){$('jMsg').textContent=errText(e)}}
$('qAddrUse').addEventListener('click',function(){if(J&&J.locGuess)addrSave(J.locGuess)});
$('qAddrEd').addEventListener('click',function(){$('qAddrV').value=J.locGuess||J.loc||'';$('qAddrF').hidden=false;this.hidden=true;$('qAddrV').focus()});
$('qAddrSv').addEventListener('click',function(){var v=$('qAddrV').value.trim();if(v)addrSave(v)});
$('qAddrV').addEventListener('keydown',function(e){if(e.key==='Enter'){e.preventDefault();$('qAddrSv').click()}});
function renderQuote(){
  var wi=whenInfo();$('qWhen').textContent=[wi?wi.day+', '+wi.time:J.when].filter(Boolean).join(' - ');addrDraw();
  $('qCost').value=J.parts===''||J.parts==null?'':J.parts;$('qTexted').checked=!!J.texted;
  $('qMsg').dataset.edited='';$('qMsg').value='';
  Q={lines:parseSvc(J.svc),alt:[],fi:1};QSAVED=false;QREADY=false;qPickFill();qDraw();estDraw();altDraw(true)}
var STOP={and:1,change:1,replacement:1,replace:1,the:1,of:1,per:1,axle:1,includes:1,disposal:1,service:1};
function toks(s){return String(s||'').toLowerCase().replace(/\(.*?\)/g,' ').split(/[^a-z0-9]+/).filter(function(w){return w&&!STOP[w]}).map(function(w){return w.length>3?w.replace(/s$/,''):w})}
function priceFor(name){var t=toks(name),best=null,bs=0;
  (PRICES||[]).forEach(function(p){if(p.p===''||p.p==null||p.t==='Fee'||p.t==='Parts'||p.t==='Labor')return;var pt=toks(p.n);if(!pt.length)return;
    var all=pt.every(function(w){return t.indexOf(w)>=0});if(all&&pt.length>bs){bs=pt.length;best=p}});
  return best}
async function loadQuote(){
  AO=null;AOJ=null;AOOPEN=true;$('aoList').innerHTML='';$('aoList').hidden=false;$('aoTog').hidden=true;$('aoMsg').textContent='';$('aoGo').textContent='Suggest';$('aoSub').textContent=CFG.ai?'AI picks for this vehicle and job':'Parts and checks that go with this job';
  try{if(!PRICES.length||PRICES.loaded!==true){PRICES=await gs('getPriceList');PRICES.loaded=true;qPickFill()}}catch(e){}
  var j0=J;
  try{var raw=await gs('getQuote',[J.ts]);if(J!==j0)return;
    if(raw){var q=JSON.parse(raw);if(q&&q.lines){Q={lines:q.lines,alt:Array.isArray(q.alt)?q.alt:[],fi:q.fi?1:0};QSAVED=true;altDraw(true);qMsgAuto();if(qReprice())qAuto();else if(Q.lines.some(function(l){return l.opt})&&J.override!==''&&J.override!=null&&r2(Number(J.override))!==r2(qTotal()))qAuto();qDraw();if(!J.est&&qTotal()>0)estMake();else estDraw()}}
    else{if(!Q.lines.length||Q.lines.some(function(l){return l.u}))Q={lines:parseSvc(J.svc),alt:Q.alt||[],fi:1};Q.lines.forEach(ensureParts);
      var ch=false;Q.lines.forEach(function(l){if(l.p===''||l.p==null){var it=priceFor(l.n);if(it){l.p=Number(it.p);l.man=1;ch=true}}});qReprice();qDraw();if(ch)qAuto()}}
  catch(e){}
  if(J===j0){QREADY=true;if(TAB==='p')payLinks()}}
$('qCustom').addEventListener('click',function(){Q.lines.push({n:'',p:'',f:false});qDraw();var ns=document.querySelectorAll('#qLines .qline input[type=text]'),n=ns[ns.length-1];if(n){n.focus();n.scrollIntoView({block:'center'})}});
$('qAdd').addEventListener('click',function(){var v=$('qPick').value;if(v==='')return;var p=PRICES[+v];
  var at=Q.lines.length,fx=p.p!==''&&p.p!=null,nl={n:p.n,p:fx?Number(p.p):'',f:false};if(fx)nl.man=1;ensureParts(nl);Q.lines.push(nl);$('qPick').value='';
  var add=pkgItems(p.i).filter(function(it){return !aoHave(it.n)});
  add.forEach(function(it){var ol={n:it.n,opt:1,why:it.why||'Already reached for the '+cleanN(p.n).toLowerCase()+', so it costs less to do now.',p:'',f:false};ensureParts(ol);Q.lines.push(ol)});
  qReprice();qDraw();qAuto();$('jMsg').textContent='Added '+p.n+(add.length?' and '+add.length+' recommended item'+(add.length>1?'s':''):'')+'. Type the labor hours on each line'+(add.length?' (0 if it overlaps the main job)':'')+'.';
  if(p.p===''||p.p==null){var f=document.querySelectorAll('#qLines .qline')[at];f=f&&f.querySelector('.qhr input');if(f){f.focus();f.scrollIntoView({block:'center'})}}});
/* While you're in there: add-on suggestions for the quote. Built-in list, or Claude when an AI key is set up. Prices come only from the price list. */
var AO=null,AOJ=null,AOOPEN=true;
/* The suggestions list folds up: tap the bar to drop it down or tuck it away. */
function aoFold(){var t=$('aoTog'),n=AO&&AOJ===J?AO.items.length:0;t.hidden=!n;$('aoList').hidden=!AOOPEN&&n>0;
  t.setAttribute('aria-expanded',AOOPEN?'true':'false');t.textContent=(AOOPEN?'Hide ':'Show ')+n+(n===1?' suggestion':' suggestions')+(AOOPEN?' \u25B4':' \u25BE')}
$('aoTog').addEventListener('click',function(){AOOPEN=!AOOPEN;aoFold()});
function aoJobs(){return Q.lines.map(function(l){return cleanN(l.n)}).filter(function(n){return n&&!/^(parts:?|labor|additional parts|long distance)/i.test(n)})}
function aoHave(n){var t=toks(n);return Q.lines.some(function(l){var lt=toks(l.n);return t.length&&t.every(function(w){return lt.indexOf(w)>=0})})}
function aoDraw(){var box=$('aoList');box.innerHTML='';aoFold();if(!AO||AOJ!==J)return;
  if(AO.tip){box.appendChild(el('p','aotip',AO.tip))}
  AO.items.forEach(function(it){var r=el('div','aoi'),t=el('div','t'),lv=el('i','lv '+it.lvl,{do:'Do with this job',suggest:'Worth offering',check:'Check it'}[it.lvl]||'Worth offering');
    t.appendChild(lv);t.appendChild(el('b','',it.n));t.appendChild(el('span','',it.why+(it.h>0?' About '+it.h+' hr extra.':'')));r.appendChild(t);
    var on=aoHave(it.n),b=el('button','btn sm',on?'Added':'+ Add');b.type='button';b.disabled=on;
    b.addEventListener('click',function(){var h='';
      var ol={n:it.n,h:h,opt:1,why:it.why||'',p:'',f:false};ensureParts(ol);Q.lines.push(ol);
      qReprice();qDraw();qAuto();aoDraw();
      $('aoMsg').textContent='Added '+it.n+' as a recommended item'+'. Type the extra hours on its line (0 if the labor overlaps).'});
    r.appendChild(b);box.appendChild(r)});
  if(!AO.items.length)box.appendChild(el('p','hint','Nothing extra for this job.'))}
$('aoGo').addEventListener('click',async function(){var b=this,jobs=aoJobs(),j0=J;if(!jobs.length){$('aoMsg').textContent='Add a service to the quote first.';return}
  var again=AO&&AOJ===J&&AO.src==='ai';b.disabled=true;b.textContent='Thinking...';$('aoMsg').textContent=CFG.ai?'Asking AI about this '+(ymm(J)||'vehicle')+'...':'';
  try{var r=await gs('aiSuggest',[j0.row,j0.ts,{jobs:jobs,fresh:again}]);if(J!==j0)return;AO=r;AOJ=J;AOOPEN=true;
    $('aoMsg').textContent=r.err?'AI not available ('+r.err+'). Showing the built-in list.':r.src==='ai'?'From AI for this '+(ymm(J)||'vehicle')+'. Double-check before quoting.':'';aoDraw()}
  catch(e){if(J===j0)$('aoMsg').textContent='Could not get suggestions: '+errText(e)}
  finally{b.disabled=false;b.textContent=AO&&AOJ===J&&AO.src==='ai'?'Ask again':'Suggest'}});
$('qPart').addEventListener('click',function(){Q.lines.push({n:'Parts: ',p:'',f:false});qDraw()});
$('qLab').addEventListener('click',function(){Q.lines.push({n:'Labor',p:'',f:false,parts:[]});qDraw()});
$('qMsg').addEventListener('input',function(){this.dataset.edited='1';$('qSms').href=sms(J.phone,this.value)});
$('qFee').addEventListener('click',function(){
  if(Q.lines.some(function(l){return /distance/i.test(l.n)})){$('jMsg').textContent='Distance fee is already on this quote.';return}
  var hit=PRICES.filter(function(p){return /distance/i.test(p.n)})[0];
  Q.lines.push({n:hit?hit.n:'Long distance fee',p:hit&&hit.p!==''?hit.p:20,f:false,man:1,parts:[]});qDraw();qAuto()});
/* ---------- text scripts ---------- */
var SCRIPTS=[
 ['Quote',function(){return quoteText()}],
 ['Suggest other times',function(){return altText()}],
 ['Recommendations from the inspection',function(){return irText()||'[Tap a red square on the Inspection tab to add recommendations. They fill in here.]'}],
 ['Quote follow-up (no reply yet)',function(){return 'Hi '+first(J.name)+', it\u2019s Dane with Great Dane Auto Care, following up on your estimate'+(J.est&&J.est.url?': '+J.est.url:'.')+'\nReply with a day and time that work and I\u2019ll come to you.'}],
 ['Appointment confirmation',function(){var ap=J.appt?apptInfo(J.appt):null,w=ap||whenInfo();return 'Hi '+first(J.name)+', it\u2019s Dane with Great Dane Auto Care. You\u2019re confirmed for '+(w?w.day+' at '+w.time:'[day and time]')+(J.loc?' at '+J.loc:'')+'. I\u2019ll text when I\u2019m on my way.'}],
 ['Day-before reminder',function(){var ap=J.appt?apptInfo(J.appt):null,w=ap||whenInfo();return 'Hi '+first(J.name)+', see you tomorrow'+(w?', '+w.day+' at '+w.time:'')+(J.loc?' at '+J.loc:'')+'. Please park on level ground. Reply here to reschedule. - Dane, Great Dane Auto Care'}],
 ['On my way',function(){return 'Hi '+first(J.name)+', it\u2019s Dane. On my way, about [15] minutes out.'}],
 ['Extra work needs approval',function(){return 'Hi '+first(J.name)+', it\u2019s Dane. While working on your '+(ymm(J)||'vehicle')+' I found [what I found]. It would be [amount] to fix. Want me to do it today? I won\u2019t do anything without your OK.'}],
 ['Inspection report',function(){return 'Hi '+first(J.name)+', here is the inspection report for your '+(ymm(J)||'vehicle')+': '+(J.report||'[report link]')}],
 ['Bill',function(){return billText()}],
 ['Thank you + review request',function(){return reviewText()}],
 ['Check-in (past customer)',function(){return 'Hi '+first(J.name)+', it\u2019s Dane with Great Dane Auto Care. Is your '+(ymm(J)||'vehicle')+' due for an oil change or a check-up? '+(CFG.book?'Book a time here: '+CFG.book:'Reply with a day and I\u2019ll come to you.')}]
];
/* ---------- price list screen ---------- */
var PR=[],prT=null;
async function prSaveNow(){clearTimeout(prT);prT=null;
  try{PRICES=await gs('savePriceList',[PR]);PRICES.loaded=true;$('prMsg').textContent='Saved.'}catch(e){$('prMsg').textContent='Could not save: '+errText(e)}}
function prAuto(){clearTimeout(prT);$('prMsg').textContent='Saving...';prT=setTimeout(prSaveNow,1000)}
function prDraw(){
  var box=$('prRows');box.innerHTML='';
  PR.forEach(function(it,i){var r=el('div','prrow'),n=el('input'),p=el('input'),t=el('select'),x=el('button','qx','\u00d7');
    n.type='text';n.value=it.n;n.placeholder='Service or part';n.setAttribute('aria-label','Item name');
    p.type='number';p.inputMode='decimal';p.value=it.p===''?'':it.p;p.placeholder='No set price';p.setAttribute('aria-label','Fixed price (optional)');
    ['Service','Parts','Labor','Fee'].forEach(function(k){var o=el('option','',k);o.value=k;if(k===it.t)o.selected=true;t.appendChild(o)});
    x.type='button';x.setAttribute('aria-label','Remove item');
    n.addEventListener('input',function(){it.n=n.value;prAuto()});p.addEventListener('input',function(){it.p=p.value===''?'':Number(p.value);prAuto()});t.addEventListener('change',function(){it.t=t.value;prAuto()});
    x.addEventListener('click',function(){PR.splice(i,1);prDraw();prAuto()});
    var inc=el('input','inc');inc.type='text';inc.value=it.i||'';inc.placeholder='Add-ons, e.g. Water pump; Tensioner; Idler pulleys';inc.setAttribute('aria-label','Add-ons included as recommended items');
    inc.addEventListener('input',function(){it.i=inc.value;prAuto()});
    r.appendChild(n);r.appendChild(p);r.appendChild(t);r.appendChild(x);if(it.t!=='Fee'&&it.t!=='Parts')r.appendChild(inc);box.appendChild(r)});
  if(!PR.length)box.appendChild(el('p','hint','No items yet. Tap Add item.'));
  box.appendChild(el('p','hint','Your job list. Adding a job to a quote puts in the name, and you type the labor hours on the quote each time (hours x '+money(laborRate())+'/hr plus parts from the Parts tab, raised '+FEE_IN+'% for the card fee). Give an item a price only if it always costs the same, like the long distance fee. Add-ons: list what usually goes with a job, separated by semicolons, with an optional reason after a colon (Water pump; Idler pulleys; Cam seals: Often leak with age). Adding that job to a quote also adds them as recommended items the customer can uncheck.'));}
async function openPrices(){show('prices');$('prMsg').textContent='Loading...';
  try{PR=(await gs('getPriceList')).map(function(x){return {n:x.n,p:x.p,t:x.t,h:'',i:x.i||''}});$('prMsg').textContent='';prDraw()}
  catch(e){$('prMsg').textContent=errText(e)}}
$('bPrices').addEventListener('click',openPrices);
$('prAdd').addEventListener('click',function(){PR.push({n:'',p:'',t:'Service'});prDraw()});
$('prSave').addEventListener('click',async function(){this.disabled=true;$('prMsg').textContent='Saving...';
  try{PRICES=await gs('savePriceList',[PR]);PRICES.loaded=true;PR=PRICES.map(function(x){return {n:x.n,p:x.p,t:x.t,h:x.h,i:x.i||''}});prDraw();$('prMsg').textContent='Saved. New quotes use these prices.'}
  catch(e){$('prMsg').textContent=errText(e)}this.disabled=false});
$('qTexted').addEventListener('change',function(){saveJob({texted:this.checked},true)});
$('qSms').addEventListener('click',function(){qDirty=true;qFlush();J.texted=true;renderNext();if(!$('qTexted').checked){$('qTexted').checked=true;saveJob({texted:true},true)}});
var pT=null;
async function loadPay(){var j0=J;J.pay=null;try{var r=await gs('getPayLink',[J.ts]);if(J===j0){J.pay=r;payLinks()}}catch(e){}}
var apT=null,PAYOFF=false;
function autoPayLink(){if(PAYOFF||CFG.card||!J||TAB!=='p')return;var t=amt();if(!(t>0)||payUrl()||J.payTried===t)return;
  clearTimeout(apT);apT=setTimeout(function(){if(TAB!=='p'||payUrl()||amt()!==t)return;J.payTried=t;$('pLink').click()},1500)}
$('pLink').addEventListener('click',async function(){
  var t=amt();if(!(t>0)){$('pMsg').textContent='Enter the amount first.';return}
  var b=this,j0=J;b.disabled=true;$('pMsg').textContent='Asking Square for a pay link...';
  try{var r=await gs('makePayLink',[J.row,J.ts,t,J.jobNo,J.name]);if(J===j0){J.pay=r;payLinks();$('pMsg').textContent='Pay link made for '+money(r.amt)+'.'}}
  catch(e){if(/not set up/i.test(errText(e)))PAYOFF=true;if(J===j0)$('pMsg').textContent=errText(e)}
  b.disabled=false});
var aiT=null;
function autoInv(){if(!J||TAB!=='p'||!XREADY||!QREADY)return;var t=amt(),k=invKey();if(!(t>0)||invUrl()||!X.odo||J.invTried===k)return;if(!payUrl()&&!PAYOFF&&!CFG.card&&!$('pPaid').checked)return;
  clearTimeout(aiT);aiT=setTimeout(function(){if(TAB!=='p'||invUrl()||invKey()!==k)return;J.invTried=k;$('pInv').click()},2500)}
$('pInv').addEventListener('click',async function(){
  var t=amt();if(!(t>0)){$('pMsg').textContent='Enter the amount first.';return}
  var b=this,j0=J;b.disabled=true;if(xT)await xFlush();if(qDirty||qT)await qFlush();$('pMsg').textContent='Making the invoice...';
  try{var r=await gs('makeInvoice',[J.row,J.ts,{key:invKey(),amt:t,odo:X.odo||'',tag:X.tag||'',pay:payUrl()||'',paid:$('pPaid').checked,method:$('pMethod').selectedOptions[0].text.split(':')[0]}]);if(J===j0){J.inv=r;payLinks();$('pMsg').textContent='Invoice made for '+money(r.amt)+'.'}}
  catch(e){if(J===j0)$('pMsg').textContent=errText(e)}
  b.disabled=false});
['pOdo','pTag'].forEach(function(id){$(id).addEventListener('input',function(){X[this.dataset.x]=this.value;xAuto();invDraw();autoInv()})});
function payBody(){return {done:$('pDone').checked,paid:$('pPaid').checked?$('pAmt').value:'',parts:$('pParts').value}}
async function payFlush(){clearTimeout(pT);if(!pT)return;pT=null;var ok=await saveJob(payBody(),true);$('pMsg').textContent=ok?'Saved.':''}
function payAuto(){clearTimeout(pT);$('pMsg').textContent='Saving...';pT=setTimeout(payFlush,1000)}
$('pAmt').addEventListener('input',function(){this.dataset.man='1';payLinks();payProfit();payAuto()});
$('pPaid').addEventListener('change',function(){if(this.checked){$('pDone').checked=true;if(!$('pAmt').value)payFill()}payAuto();invDraw();autoInv()});
$('pDone').addEventListener('change',payAuto);
/* ---------- parts page ---------- */
var X={},xT=null;
/* AutoZone is the go-to store: new part lines and receipts start with it, and Find searches it unless another store is typed. */
var MAIN_STORE='AutoZone';
var STORES=[['AutoZone','https://www.autozone.com/searchresult?searchText='],['O\'Reilly','https://www.oreillyauto.com/search?q='],['Advance','https://shop.advanceautoparts.com/web/SearchResults?searchTerm='],['NAPA','https://www.napaonline.com/en/search?text='],['Amazon','https://www.amazon.com/s?k='],['RockAuto','https://www.rockauto.com/']];
function engStr(d){if(!d)return '';var p=[];if(d.disp&&!isNaN(Number(d.disp)))p.push(Number(d.disp).toFixed(1)+'L');if(d.cyl)p.push(d.cyl+'-cyl');if(d.turbo&&/turbo/i.test(d.turbo))p.push('Turbo');if(d.fuel&&!/^gasoline$/i.test(d.fuel))p.push(d.fuel);return p.join(' ')}
function trimStr(d){return d?[d.trim,d.series&&d.series!==d.trim?d.series:''].filter(Boolean).join(' '):''}
function vehQ(){var d=X.dec;return [ymm(J),trimStr(d),engStr(d)].filter(Boolean).join(' ')}
function xDecDraw(msg){var d=X.dec,box=$('xDec');box.innerHTML='';$('xRe').hidden=!(msg&&String(J&&J.vin||'').replace(/\W/g,'').length===17&&!/looking/i.test(msg));
  if(msg||!d){box.textContent=msg||'No details yet.';return}
  [['Trim',trimStr(d)],['Engine',[engStr(d),d.engineModel].filter(Boolean).join(' - ')],['Power',d.hp?d.hp+' hp':''],['Drive',d.drive],['Trans',d.trans],['Body',d.body]].forEach(function(r){if(!r[1])return;var l=el('div');l.appendChild(el('b','',r[0]+': '));l.appendChild(document.createTextNode(r[1]));box.appendChild(l)});
  if(!box.childNodes.length)box.textContent='The VIN decoder had no details for this vehicle.'}
async function xDecode(force){
  var v=String(J.vin||'').toUpperCase().replace(/[^A-Z0-9]/g,'');
  if(v.length!==17){xDecDraw('Add a 17-character VIN to this job to see trim and engine.');return}
  if(X.dec&&X.dec.vin===v&&!force){xDecDraw();return}
  xDecDraw('Looking up...');var j0=J;
  try{var d=await gs('decodeVin',[v]);if(J!==j0)return;X.dec=d;xDecDraw();xDraw(true);xAuto()}
  catch(e){if(J===j0)xDecDraw(errText(e))}}
$('xRe').addEventListener('click',function(){xDecode(true)});
function xLinks(){
  var base=vehQ();
  $('xLook').href='https://www.google.com/search?q='+encodeURIComponent(base+' engine oil weight and capacity')}
function oilName(type){var w=String(X.wt||'').trim(),c=String(X.cap||'').trim();return 'Oil'+(w?' '+w:'')+(type?' '+type:'')+(c?' ('+c+' qt)':'')}
/* Every part on the job: quote lines (declined recommended lines drop off) and inspection recommendations. */
function shopItems(){var out=[],est=J&&J.est,sg=!!(est&&est.status==='signed');
  Q.lines.forEach(function(l){if(l.xp||!String(l.n||'').trim())return;ensureParts(l);var dec=l.opt&&sg&&!optOk(l),wait=l.opt&&!optOk(l);if(dec)return;
    (l.parts||[]).forEach(function(p){if(!p.oil&&!String(p.n||'').trim())return;out.push({p:p,o:l,q:1,s:cleanN(l.n).trim(),skip:wait,tag:l.opt?(wait?'Recommended, waiting on the customer':'Recommended, approved'):''})})});
  (S&&S.recs||[]).forEach(function(r){if(r.refer||!String(r.n||'').trim())return;ensureRecParts(r);var ok=recOk(r.n);
    (r.pts||[]).forEach(function(p){if(!p.oil&&!String(p.n||'').trim())return;out.push({p:p,o:r,rec:1,s:String(r.n).trim(),skip:!ok,tag:ok?'Approved recommendation':'Recommendation, not approved yet'})})});
  return out}
function allParts(){var a=[];Q.lines.forEach(function(l){(l.parts||[]).forEach(function(p){a.push(p)})});(S&&S.recs||[]).forEach(function(r){(r.pts||[]).forEach(function(p){a.push(p)})});return a}
function itemSaved(it){if(it.rec){if(recReprice()){irDraw()}irPaint();touch();recSync()}else{qReprice();qAuto()}xAuto()}
function xItem(it){var d=it.p,r=el('div','prow2'+(d.got?' got':'')),h=el('div','prh'),cb=document.createElement('input'),lb=el('label','xchk');
  cb.type='checkbox';cb.checked=!!d.got;cb.setAttribute('aria-label','Bought '+partName(d,it.o.n));
  cb.addEventListener('change',function(){if(cb.checked)d.got=1;else delete d.got;r.classList.toggle('got',cb.checked);xProg();itemSaved(it)});
  var nm=el('b',d.oil?'xoilname':'',partName(d,it.o.n));nm.dataset.own=it.o.n||'';lb.appendChild(cb);lb.appendChild(nm);h.appendChild(lb);r.appendChild(h);
  r.appendChild(el('small','rtag'+(it.tag&&/approved$/i.test(it.tag)?' ok':''),'For: '+it.s+(it.tag?' · '+it.tag:'')));
  var g=el('div','prg');
  function inp(ph,key,mode){var e=document.createElement('input');e.type='text';if(mode)e.inputMode=mode;e.placeholder=ph;e.value=d[key]||'';e.setAttribute('aria-label',partName(d,it.o.n)+' '+ph);
    e.addEventListener('input',function(){d[key]=e.value;find();if(key==='pr'||key==='p5'||key==='p1'){oilUpd();sumUpdate();itemSaved(it)}else{xAuto();if(it.rec)touch();else qAuto()}});return e}
  var pn=inp('Part # or brand','pn'),pr=d.oil?null:inp('Price $','pr','decimal');
  if(d.st==null){d.st=MAIN_STORE;var ma=storeAddr(MAIN_STORE,d);if(ma&&!(d.sa||'').trim()){d.sa=ma;d.saAuto=1}}
  var sel=document.createElement('input');sel.type='text';sel.placeholder='Store (type it in)';sel.autocomplete='off';sel.value=d.st||'';sel.setAttribute('aria-label',partName(d,it.o.n)+' store');
  var a=el('a','btn','Find');a.target='_blank';a.rel='noopener';
  var dt=document.createElement('details');dt.className='pd';var sm=document.createElement('summary');dt.appendChild(sm);
  function find(){var t=(sel.value||'').trim().toLowerCase().replace(/[^a-z]/g,''),all=STORES.concat([['Walmart','https://www.walmart.com/search?q=']]);
    var st=t?all.filter(function(x){var n=x[0].toLowerCase().replace(/[^a-z]/g,'');return n.indexOf(t)===0||t.indexOf(n)===0})[0]:null;
    var q=(d.pn||'').trim()||(d.oil?[String(X.wt||'').trim(),oilType(it.o.n),'motor oil'].filter(Boolean).join(' '):vehQ()+' '+partName(d,it.o.n));
    if(st){a.href=st[1]+(st[0]==='RockAuto'?'':encodeURIComponent(q));a.textContent='Find at '+st[0]}
    else{a.href='https://www.google.com/search?q='+encodeURIComponent(q+(t?' '+sel.value.trim():''));a.textContent='Search for this part'}
    sm.textContent=(d.pn&&d.pn.trim()?'Part: '+d.pn.trim()+' - ':'')+'Part number (optional)'}
  var ai=document.createElement('input');ai.type='text';ai.placeholder='Store address (optional)';ai.autocomplete='off';ai.value=d.sa||'';ai.setAttribute('aria-label',partName(d,it.o.n)+' store address');
  var ad=el('a','btn','Directions');ad.target='_blank';ad.rel='noopener';
  function adUpd(){var v=(d.sa||'').trim();ad.hidden=!v;if(v)ad.href=mapsUrl(v)}
  function saveSoft(){xAuto();if(it.rec)touch();else qAuto()}
  ai.addEventListener('input',function(){d.sa=ai.value;delete d.saAuto;storeMem(d.st,d.sa);adUpd();saveSoft()});
  sel.addEventListener('input',function(){d.st=sel.value;find();var m=storeAddr(d.st,d);if(m&&(!(d.sa||'').trim()||d.saAuto)){d.sa=m;d.saAuto=1;ai.value=m}else if(d.saAuto&&!m){d.sa='';ai.value='';delete d.saAuto}adUpd();saveSoft()});
  sel.addEventListener('change',function(){xDraw()});find();adUpd();
  var dg=el('div','prg2');dg.appendChild(pn);dt.appendChild(dg);g.appendChild(sel);if(pr)g.appendChild(pr);else sel.style.gridColumn='1/-1';r.appendChild(g);
  var ar=el('div','qaddr sar');ar.appendChild(ai);ar.appendChild(ad);r.appendChild(ar);
  if(d.oil){var og=el('div','prg oilp');[['p5','5 qt jug $'],['p1','1 qt bottle $']].forEach(function(o){var l2=document.createElement('label');l2.appendChild(el('small','',o[1].replace(' $','')));l2.appendChild(inp(o[1],o[0],'decimal'));og.appendChild(l2)});r.appendChild(og);var q=el('p','hint xoilq','');r.appendChild(q)}
  var fr=el('div','acts');fr.appendChild(a);r.appendChild(fr);r.appendChild(dt);return r}
function xProg(){var e=$('xProg');if(!e)return;var it=shopItems().filter(function(x){return !x.skip}),g=it.filter(function(x){return x.p.got}).length;e.textContent=it.length?g+' of '+it.length+' bought':''}
function xDraw(){$('xNotesW').hidden=!String((X&&X.notes)||'').trim();
  var v=String(J.vin||'').toUpperCase().replace(/[^A-Z0-9]/g,'');$('xVin').textContent=v||'No VIN given';$('xCopy').hidden=v.length!==17;
  $('xOwn').textContent=/^\s*y/i.test(String(J.own||''))?'Customer is supplying their own parts.':'';
  $('pOdo').value=X.odo||'';$('pTag').value=X.tag||'';if(J)invDraw();$('xWt').value=X.wt||'';$('xCap').value=X.cap||'';$('xNotes').value=X.notes||'';
  var items=shopItems();$('xOilWrap').hidden=!items.some(function(it){return it.p.oil});
  var box=$('xRows');box.innerHTML='';
  if(!items.length)box.appendChild(el('div','emp','No parts yet. Add them under each job on the Quote tab.'));
  else{var pg=el('p','xprog');pg.id='xProg';box.appendChild(pg)}
  var groups={},order=[];items.forEach(function(it){var g=String(it.p.st||'').trim()||'No store yet',k=g.toLowerCase();if(!groups[k]){groups[k]={n:g,a:[]};order.push(k)}groups[k].a.push(it)});
  order.sort(function(a,b){return (a==='no store yet')-(b==='no store yet')});
  order.forEach(function(k){var g=groups[k],hd=el('div','xgrp');hd.appendChild(el('b','',g.n));hd.appendChild(el('small','',g.a.length+(g.a.length>1?' parts':' part')));box.appendChild(hd);
    g.a.forEach(function(it){box.appendChild(xItem(it))})});
  if(items.length)box.appendChild(el('p','hint','Add or remove parts under each job on the Quote tab, or under a recommendation on the Inspect tab. Change a store and the part moves to that store’s list.'));
  xProg();sumDraw();recDraw();xLinks();oilUpd()}
/* store addresses: remembered per store name on this device, and shared between parts on the same job */
function storeKey(n){return String(n||'').toLowerCase().replace(/[^a-z0-9]/g,'')}
function storeMem(n,a){var k=storeKey(n);a=String(a||'').trim();if(!k)return;try{var m=JSON.parse(localStorage.getItem('gdStoreAddr')||'{}');if(a)m[k]=a;else delete m[k];localStorage.setItem('gdStoreAddr',JSON.stringify(m))}catch(e){}}
function storeAddr(n,self){var k=storeKey(n);if(!k)return '';var pp=allParts();
  for(var q=0;q<pp.length;q++){var o=pp[q];if(o&&o!==self&&storeKey(o.st)===k&&(o.sa||'').trim()&&!o.saAuto)return o.sa.trim()}
  try{return JSON.parse(localStorage.getItem('gdStoreAddr')||'{}')[k]||''}catch(e){return ''}}
function xAuto(){oilUpd();sumUpdate();renderNext();clearTimeout(xT);$('xMsg').textContent='Saving...';xT=setTimeout(xFlush,1000)}
/* The itemized parts list the estimate, deposit and invoice read (saved with the job's parts). */
function xSnapshot(){try{return shopItems().map(function(it){var d=it.p,c=partCost(d),o={n:partName(d,it.o.n),st:String(d.st||'').trim(),pr:c===null?'':c,pn:String(d.pn||'').trim(),s:it.s};if(String(d.sa||'').trim())o.sa=String(d.sa).trim();if(it.rec)o.rec=1;return o})}catch(e){return X.list||[]}}
async function xFlush(){clearTimeout(xT);xT=null;X.list=xSnapshot();var j0=J,body=JSON.stringify(X),rec=JSON.stringify(X.rec||[]);
  try{await gs('saveParts',[j0.ts,body]);if(X.rec&&X.rec.length||X.recSaved){X.recSaved=!!(X.rec&&X.rec.length);await gs('saveReceipts',[j0.ts,j0.jobNo,j0.name,rec])}if(J===j0)$('xMsg').textContent='Saved.'}catch(e){$('xMsg').textContent=errText(e)}}
var XREADY=false;
async function loadParts(){
  X={};XREADY=false;xDraw();xDecDraw('Looking up...');var j0=J;
  try{var raw=await gs('getParts',[J.ts]);if(J!==j0)return;if(raw){X=JSON.parse(raw)||{};xDraw()}XREADY=true;renderNext();if(TAB==='p')payLinks()}catch(e){}
  if(J===j0){profit();qRepriceSave();recRepriceSave();xSyncSoon()}
  if(J===j0)xDecode(false)}
['xWt','xCap','xNotes'].forEach(function(id){$(id).addEventListener('input',function(){X[this.dataset.x]=this.value;document.querySelectorAll('.xoilname').forEach(function(e){e.textContent=oilName(oilType(e.dataset.own||''))});
  if(id==='xCap'){oilUpd();qRepriceSave();recRepriceSave()}xAuto()})});

/* copy VIN */
function copyText(t,done){
  function fb(){try{var ta=document.createElement('textarea');ta.value=t;ta.setAttribute('readonly','');ta.style.position='fixed';ta.style.opacity='0';document.body.appendChild(ta);ta.select();ta.setSelectionRange(0,999);var ok=document.execCommand('copy');document.body.removeChild(ta);done(ok)}catch(e){done(false)}}
  if(navigator.clipboard&&navigator.clipboard.writeText){navigator.clipboard.writeText(t).then(function(){done(true)},fb)}else fb()}
$('xCopy').addEventListener('click',function(){var v=$('xVin').textContent.replace(/[^A-Z0-9]/gi,'');var b=this;
  if(v.length!==17){b.textContent='No VIN to copy';setTimeout(function(){b.textContent='Copy VIN'},1500);return}
  copyText(v,function(ok){b.textContent=ok?'Copied!':'Press and hold the VIN to copy';setTimeout(function(){b.textContent='Copy VIN'},1800)})});

/* final parts cost */
var XS={},XL=[];
function pNum(v){v=parseFloat(String(v==null?'':v).replace(/[^0-9.]/g,''));return isNaN(v)?null:v}
/* oil: cheapest mix of 5 qt jugs and 1 qt bottles for the capacity */
function oilPart(){var o=null;shopItems().forEach(function(it){if(!o&&it.p.oil)o=it.p});return o}
function oilBuy(d){d=d||oilPart()||{};var p5=pNum(d.p5),p1=pNum(d.p1),c=pNum(X.cap),as=false;
  if(p5===null&&p1===null)return null;if(!(c>0)){c=5;as=true}
  var best=null,max=Math.ceil(c/5-1e-9);
  for(var n5=0;n5<=max;n5++){var n1=Math.max(0,Math.ceil(c-5*n5-1e-9));if((n5&&p5===null)||(n1&&p1===null))continue;var t=r2(n5*(p5||0)+n1*(p1||0));if(!best||t<best.cost)best={n5:n5,n1:n1,cost:t}}
  if(best){best.c=c;best.as=as}return best}
function oilText(d){var b=oilBuy(d);if(!b)return 'Enter the 5 qt and/or 1 qt price. It picks the cheapest mix for the capacity.';
  var parts=[];if(b.n5)parts.push(b.n5+' \u00d7 5 qt');if(b.n1)parts.push(b.n1+' \u00d7 1 qt');
  return 'Buy '+parts.join(' + ')+' for '+b.c+' qt'+(b.as?' (capacity not entered, assuming 5)':'')+': '+money(b.cost)}
function oilUpd(){document.querySelectorAll('.xoilq').forEach(function(e){e.textContent=oilText()})}
function sumDraw(){
  var box=$('xSum');box.innerHTML='';XS={};XL=[];
  shopItems().forEach(function(it,i){XL.push({k:'i'+i,p:it.p,n:partName(it.p,it.o.n)+(it.skip?(it.rec?' (recommendation)':' (if approved)'):''),skip:it.skip})});
  var det=document.createElement('details');det.className='pd';var dsm=document.createElement('summary');dsm.textContent='Line items + sales tax';XS._dsm=dsm;det.appendChild(dsm);
  XL.forEach(function(l){var r=el('div','sumr');r.appendChild(el('span','',l.n));var tw=el('em','','');r.appendChild(tw);det.appendChild(r);XS['_w'+l.k]=tw});
  var tx=el('div','sumx');tx.appendChild(el('span','','Sales tax %'));var ti=document.createElement('select'),tv=String(X.tax!=null&&X.tax!==''?X.tax:taxPct()).replace(/[^0-9.]/g,''),opts=[['7','7% Brevard'],['6','6% state only'],['0','0% no tax']];if(!opts.some(function(o){return o[0]===tv}))opts.unshift([tv,tv+'%']);opts.forEach(function(o){var op=el('option','',o[1]);op.value=o[0];if(o[0]===tv)op.selected=true;ti.appendChild(op)});ti.setAttribute('aria-label','Sales tax percent');ti.addEventListener('change',function(){X.tax=ti.value;xAuto()});tx.appendChild(ti);det.insertBefore(tx,dsm.nextSibling);XS._ti=ti;
  var t=el('div','sumt');t.appendChild(el('span','','Total with tax'));var tb=el('b','','$0');t.appendChild(tb);box.appendChild(t);XS._t=tb;box.appendChild(det);sumUpdate()}
function taxPct(){var v=Number(CFG.tax);return isNaN(v)||CFG.tax===''||CFG.tax==null?7:v}
function curTax(){var v=pNum(XS._ti?XS._ti.value:X.tax);return v===null?taxPct():v}
function sumUpdate(){
  if(!XS._t)return;var total=0,rate=curTax()/100;
  XL.forEach(function(l){var eff=partCost(l.p),w=eff!==null?Math.round(eff*(1+rate)*100)/100:null;var e=XS['_w'+l.k];if(e)e.textContent=w!==null?money(w)+(l.skip?' (not in total)':''):'';if(w!==null&&!l.skip)total+=w});
  total=Math.round(total*100)/100;XS._t.textContent=money(total)||'$0';if(XS._dsm)XS._dsm.textContent='Line items + sales tax ('+curTax()+'%)';
  if(total>0||X.pushed){X.pushed=total>0;var s=total>0?String(total):'';
    if($('pParts').value!==s){$('pParts').value=s;$('qCost').value=s;profit();payAuto()}}
  if(XREADY){qRepriceSave();recRepriceSave()}}
/* ---------- messages tab ---------- */
var M={log:[],follow:'',loaded:false},mT=null;
function mFmt(iso){var d=new Date(iso);if(isNaN(d))return '';var days=['Sun','Mon','Tue','Wed','Thu','Fri','Sat'],h=d.getHours(),ap=h>=12?'PM':'AM';return days[d.getDay()]+' '+(d.getMonth()+1)+'/'+d.getDate()+', '+(h%12||12)+':'+('0'+d.getMinutes()).slice(-2)+' '+ap}
function mDraw(){
  var box=$('mThread');box.innerHTML='';
  if(!M.log.length){box.appendChild(el('div','emp',''+(CFG.tw?'No texts yet. Type below to text this customer. Their replies show up here.':'No messages yet. Texts you tap from this job show up here.')))}
  M.log.forEach(function(e,i){
    var b=el('div','bub '+(e.k==='sent'?'sent':e.k==='in'?'in':'note'));
    b.appendChild(document.createTextNode(e.x));
    var tw=e.via==='tw';if(tw)b.classList.add('tw');
    var s=el('small','',(e.k==='sent'?(tw?(e.auto?'Auto text, ':'Sent from the app, '):'You tapped Text, '):e.k==='in'?(tw?'Customer texted, ':'Customer, '):'Note, ')+mFmt(e.t));
    if(!tw){var x=el('button','', '\u00d7');x.type='button';x.setAttribute('aria-label','Delete this entry');
    x.addEventListener('click',function(){M.log.splice(i,1);mDraw();mAuto();payVis()});
    s.appendChild(x)}b.appendChild(s);box.appendChild(b)});
  box.scrollTop=box.scrollHeight}
function mAdd(k,x,s){x=String(x||'').trim();if(!x)return;var e={k:k,t:new Date().toISOString(),x:x};if(s)e.s=s;M.log.push(e);mDraw();mAuto();payVis()}
function mAuto(){clearTimeout(mT);$('mMsg').textContent='Saving...';mT=setTimeout(mFlush,800)}
async function mFlush(){clearTimeout(mT);mT=null;var j0=J;if(!M.loaded){mT=setTimeout(mFlush,800);return}
  var body=JSON.stringify({log:M.log,follow:M.follow||''});
  try{await gs('saveMsgs',[j0.ts,body]);if(J===j0)$('mMsg').textContent='Saved.'}catch(e){$('mMsg').textContent=errText(e)}}
async function loadMsgs(){
  M={log:[],follow:'',loaded:false};mDraw();payVis();var j0=J;
  try{var raw=await gs('getMsgs',[J.ts]);if(J!==j0)return;
    var early=M.log;
    if(raw){var o=JSON.parse(raw)||{};M.log=(Array.isArray(o.log)?o.log:[]).concat(early);M.follow=M.follow||o.follow||''}
    M.loaded=true;mDraw();payVis();if(early.length)mAuto()}catch(e){if(J===j0)$('mMsg').textContent=errText(e)}}
$('mReply').addEventListener('click',function(){mAdd('in',$('mIn').value);$('mIn').value=''});
[['qSms','Quote'],['pBill','Bill'],['pRev','Review request'],['iSms','Inspection report'],['altSms','Other times']].forEach(function(p){
  $(p[0]).addEventListener('click',function(){
    var h=this.getAttribute('href')||'',i=h.indexOf('body='),t='';
    try{t=i>=0?decodeURIComponent(h.slice(i+5)):''}catch(e){}
    mAdd('sent',t||p[1],p[1])})});

/* ---------- Square: notice paid links ---------- */
var PAIDBUSY=false;
async function paidCheck(){if(PAIDBUSY)return;PAIDBUSY=true;
  try{var r=await gs('checkPaid',[]);if(r&&r.length){JOBS=await gs('getJobs');renderList();$('listMsg').textContent='Paid through Square: '+r.map(function(p){return p.name+' '+money(p.amt)}).join(', ')+'.'}}catch(e){}PAIDBUSY=false}
async function paidCheckJob(){if(!J||!J.pay||(J.paid!==''&&J.paid!=null)||PAIDBUSY)return;var j0=J;PAIDBUSY=true;
  try{var r=await gs('checkPaid',[j0.ts]);if(r&&r.length&&J===j0){var all=await gs('getJobs');JOBS=all;var nj=all.filter(function(x){return x.ts===j0.ts})[0];if(nj&&J===j0){Object.assign(J,nj);renderPay();renderNext();$('pMsg').textContent='Paid through Square: '+money(r[0].amt)+' (tip included).'}}}catch(e){}PAIDBUSY=false}

/* ---------- texting through Twilio ---------- */
function twOn(){return !!CFG.tw}
function twSet(o){if(o&&Array.isArray(o.log)){M.log=o.log;M.follow=M.follow||o.follow||''}mDraw();payVis()}
async function twSend(text,tag){var j0=J;text=String(text||'').trim();if(!text)throw new Error('Type a message first.');
  if(mT){clearTimeout(mT);mT=null;await mFlush()}
  var o=await gs('sendText',[j0.row,j0.ts,text,tag||'']);if(J===j0)twSet(o);seenMark(j0.ts);return o}
var MMODE='t',MTAG='';
function twUi(){var on=twOn();$('mOutBox').hidden=false;$('mOldBox').hidden=on;$('mHintTw').hidden=!on;$('mHintOld').hidden=on;
  var s=$('mTpl');if(s.options.length<2){SCRIPTS.forEach(function(x,i){var o=el('option','',x[0]);o.value=String(i);s.appendChild(o)})}s.value='';MTAG='';$('mOut').value='';mMode('t')}
$('mTpl').addEventListener('change',function(){var i=this.value;if(i==='')return;var x=SCRIPTS[+i];$('mOut').value=x[1]();MTAG=x[0]==='Bill'?'Bill':/review/i.test(x[0])?'Review request':x[0]==='Quote'?'Quote':x[0];this.value='';mMode('t');$('mOut').focus()});
$('mOut').addEventListener('input',function(){if(!this.value.trim())MTAG=''});
function mMode(m){MMODE=m;var n=m==='n',o=$('mOut');o.classList.toggle('note',n);
  $('mModeT').classList.toggle('on',!n);$('mModeN').classList.toggle('on',n);$('mModeT').setAttribute('aria-pressed',String(!n));$('mModeN').setAttribute('aria-pressed',String(n));
  o.placeholder=n?'Private note. Only you see this.':(twOn()?'Type a text, or pick a ready-made one. It goes from your business number.':'Type a text, or pick a ready-made one.');$('mSend').textContent=n?'Add note':'Send text';$('mTpl').disabled=n}
$('mModeT').addEventListener('click',function(){mMode('t');$('mOut').focus()});
$('mModeN').addEventListener('click',function(){mMode('n');$('mOut').focus()});
$('mSend').addEventListener('click',async function(){var b=this,t=$('mOut').value;
  if(MMODE==='n'){if(!t.trim())return;mAdd('note',t);$('mOut').value='';$('mMsg').textContent='Note added.';return}
  if(!t.trim()){$('mMsg').textContent='Type a message first.';return}
  if(!twOn()){var a=document.createElement('a');a.href=sms(J.phone,t);a.target='_top';document.body.appendChild(a);a.click();a.remove();mAdd('sent',t,MTAG);$('mOut').value='';MTAG='';$('mMsg').textContent='Opened in Messages.';return}
  b.disabled=true;$('mMsg').textContent='Sending...';
  try{await twSend(t,MTAG);$('mOut').value='';MTAG='';$('mMsg').textContent='Sent.';if(typeof renderNext==='function')renderNext()}catch(e){$('mMsg').textContent=errText(e)}b.disabled=false});
async function mPull(say){if(!J||!M.loaded||mT)return;var j0=J;if(say)$('mMsg').textContent='Checking...';
  try{var raw=await gs('getMsgs',[j0.ts]);if(J!==j0||mT)return;var o=raw?JSON.parse(raw)||{}:{};
    var a=Array.isArray(o.log)?o.log:[];if(JSON.stringify(a)!==JSON.stringify(M.log)){M.log=a;mDraw();payVis()}if(say)$('mMsg').textContent='Up to date.';seenMark(j0.ts)}
  catch(e){if(say)$('mMsg').textContent=errText(e)}}
setInterval(function(){if(twOn()&&J&&TAB==='m'&&!$('vJob').hidden&&document.visibilityState==='visible')mPull(false)},30000);
/* send sheet: the app's text buttons send through Twilio after one check */
var twTag='',twBtn=null;
function twOpen(text,tag,btn){twTag=tag||'';twBtn=btn;$('twTo').textContent='Text '+first(J.name)+' at '+(J.phone?fmtPh(J.phone):'no number');
  $('twMsg').value=text||'';$('twErr').textContent='';$('twPhone').href=sms(J.phone,text||'');$('twSheet').hidden=false;setTimeout(function(){$('twMsg').focus()},50)}
function twClose(){$('twSheet').hidden=true}
$('twMsg').addEventListener('input',function(){$('twPhone').href=sms(J.phone,this.value)});
$('twNo').addEventListener('click',twClose);
$('twSheet').addEventListener('click',function(e){if(e.target===this)twClose()});
$('twGo').addEventListener('click',async function(){var b=this;b.disabled=true;$('twErr').textContent='Sending...';
  try{await twSend($('twMsg').value,twTag);twClose();$('mMsg').textContent='Sent.';
    if(twBtn==='qSms'&&!$('qTexted').checked){$('qTexted').checked=true;$('qTexted').dispatchEvent(new Event('change'))}
    if(typeof renderNext==='function')renderNext()}
  catch(e){$('twErr').textContent=errText(e)}b.disabled=false});
$('twPhone').addEventListener('click',function(){mAdd('sent',$('twMsg').value,twTag);twClose()});
[['qSms','Quote'],['pBill','Bill'],['pRev','Review request'],['iSms','Inspection report'],['altSms','Other times']].forEach(function(p){
  $(p[0]).addEventListener('click',function(e){if(!twOn())return;e.preventDefault();e.stopImmediatePropagation();
    var h=this.getAttribute('href')||'',i=h.indexOf('body='),t='';try{t=i>=0?decodeURIComponent(h.slice(i+5)):''}catch(x){}
    twOpen(t,p[1],p[0])},true)});
$('aText').addEventListener('click',function(e){if(!twOn())return;e.preventDefault();tab('m');mMode('t');setTimeout(function(){$('mOut').focus()},80)});
/* new-texts card on the job list */
function seenGet(){try{return JSON.parse(localStorage.getItem('gd_seen')||'{}')||{}}catch(e){return {}}}
function seenMark(k){if(!k)return;var o=seenGet();o[k]=new Date().toISOString();try{localStorage.setItem('gd_seen',JSON.stringify(o))}catch(e){}}
async function loadInbox(){var box=$('inbox');if(!twOn()){box.hidden=true;return}
  try{var L=await gs('getInbox',[]),seen=seenGet(),since=new Date(Date.now()-14*864e5).toISOString(),by={},out=[];
    L.forEach(function(m){var k=m.ts||m.phone;if(m.t<since||(seen[k]&&seen[k]>=m.t)||by[k])return;by[k]=1;out.push(m)});
    box.innerHTML='';box.hidden=!out.length;if(!out.length)return;
    box.appendChild(el('div','ibh','New texts'));
    out.slice(0,6).forEach(function(m){var j=m.ts&&JOBS.filter(function(x){return x.ts===m.ts})[0],k=m.ts||m.phone;
      var c=el('button','ibr');c.type='button';var ph=fmtPh(m.phone);var l1=el('div','l1');l1.appendChild(el('b','',j?j.name:(m.name||ph)));l1.appendChild(el('small','',mFmt(m.t)));c.appendChild(l1);
      c.appendChild(el('span','',m.x.length>120?m.x.slice(0,120)+'...':m.x));if(!j)c.appendChild(el('small','','No job matches this number. Tap to clear.'));
      c.addEventListener('click',function(){seenMark(k);if(j){openJob(j).then(function(){});setTimeout(function(){tab('m')},0)}else loadInbox()});box.appendChild(c)})}
  catch(e){box.hidden=true}}

/* ---------- receipts ---------- */
var REC_STORES=['AutoZone','O\'Reilly','Advance','NAPA','Walmart','Amazon','Other'],recPick=null;
function today(){var d=new Date();return d.getFullYear()+'-'+('0'+(d.getMonth()+1)).slice(-2)+'-'+('0'+d.getDate()).slice(-2)}
function recDraw(){
  var box=$('xRec');box.innerHTML='';var list=X.rec||[];
  list.forEach(function(r,i){
    var d=el('div','rec');
    function inp(ph,key,type,mode){var e=document.createElement('input');e.type=type||'text';if(mode)e.inputMode=mode;e.placeholder=ph;e.value=r[key]==null?'':r[key];e.setAttribute('aria-label',ph);
      e.addEventListener('input',function(){r[key]=e.value;if(key==='amt')recTot();xAuto()});return e}
    var st=inp('Store','store');st.setAttribute('list','recStores');
    d.appendChild(st);d.appendChild(inp('Amount paid $','amt','text','decimal'));
    d.appendChild(inp('Receipt #','no'));d.appendChild(inp('Date','date','date'));
    var f=el('div','full');
    if(r.url){var a=el('a','','View receipt photo');a.href=r.url;a.target='_blank';a.rel='noopener';f.appendChild(a)}
    var pb=el('button','btn',r.url?'Retake photo':'Photo of receipt');pb.type='button';pb.addEventListener('click',function(){recPick=r;$('xRecFile').click()});f.appendChild(pb);
    var x=el('button','', 'Remove');x.type='button';x.addEventListener('click',function(){X.rec.splice(i,1);recDraw();xAuto()});f.appendChild(x);
    d.appendChild(f);box.appendChild(d)});
  if(!document.getElementById('recStores')){var dl=document.createElement('datalist');dl.id='recStores';REC_STORES.forEach(function(s){var o=document.createElement('option');o.value=s;dl.appendChild(o)});document.body.appendChild(dl)}
  var t=el('div','tot');t.id='xRecTot';box.appendChild(t);recTot()}
function recTot(){var n=0,c=0;(X.rec||[]).forEach(function(r){var v=pNum(r.amt);if(v!==null)n+=v;c++});var t=$('xRecTot');if(t)t.textContent=c?(c+' receipt'+(c>1?'s':'')+', total '+money(Math.round(n*100)/100)):'No receipts yet.'}
$('xRecAdd').addEventListener('click',function(){X.rec=X.rec||[];X.rec.push({store:MAIN_STORE,amt:'',no:'',date:today(),url:''});recDraw();xAuto()});
$('xRecFile').addEventListener('change',async function(){
  var f=this.files[0],r=recPick;this.value='';if(!f||!r)return;$('xMsg').textContent='Uploading receipt...';
  try{var d=await shrink(f,1800);var o=await gs('saveReceiptPhoto',[d.split(',')[1],'receipt-'+(J.jobNo||'job')+'-'+Date.now()+'.jpg']);r.url=o.url;recDraw();xAuto()}
  catch(e){$('xMsg').textContent=errText(e)}});
build();
function openByKey(k){k=String(k||'').replace(/\D/g,'');if(!k)return;var j=JOBS.filter(function(x){return k.length===14?keyOf(x.ts)===k:String(x.jobNo)===k})[0];if(j)openJob(j)}
loadJobs().then(function(){if(CFG.job){openByKey(CFG.job)}else if(window.google&&google.script&&google.script.url){google.script.url.getLocation(function(l){openByKey(l&&l.parameter&&l.parameter.job)})}});
/* ---------- keep data current: refresh when the app comes back into view and every minute while it is open ---------- */
var RFBUSY=false,RFLAST=0;
function jobMerge(nj){var ch={};
  ['est','rest','inv','appt','dur','report','loc','locIn','locGuess'].concat(pT?[]:['paid','done']).forEach(function(k){if(JSON.stringify(J[k])!==JSON.stringify(nj[k])){J[k]=nj[k];ch[k]=1}});
  if(ch.est){estDraw();qMsgAuto()}
  if(ch.rest){recDrawEst();insSendDraw();payFill()}
  if(ch.appt||ch.dur){renderAppt();qMsgAuto()}
  if(ch.report)renderInsp();
  if(ch.loc||ch.locIn||ch.locGuess)addrDraw();
  if(ch.paid||ch.done){renderPay();payFill()}else if(ch.inv)invDraw();
  if(Object.keys(ch).length)renderNext()}
async function refreshNow(force){
  if(RFBUSY||document.visibilityState!=='visible'||(!force&&Date.now()-RFLAST<20000))return;RFBUSY=true;RFLAST=Date.now();
  try{
    if(!$('vList').hidden){JOBS=await gs('getJobs');if(!$('vList').hidden)renderList();loadInbox();paidCheck()}
    else if(J&&!$('vJob').hidden){var j0=J;if(J.pay&&(J.paid===''||J.paid==null))await paidCheckJob();var all=await gs('getJobs');JOBS=all;var nj=all.filter(function(x){return x.ts===j0.ts})[0];if(nj&&J===j0&&!$('vJob').hidden)jobMerge(nj)}
    else if(!$('vSched').hidden){JOBS=await gs('getJobs');if(!$('vSched').hidden)renderSched()}
    else if(!$('vRem').hidden){JOBS=await gs('getJobs');if(!$('vRem').hidden)renderRem()}
  }catch(e){}
  RFBUSY=false}
document.addEventListener('visibilitychange',function(){if(document.visibilityState==='visible')refreshNow(true)});
window.addEventListener('focus',function(){refreshNow()});
window.addEventListener('pageshow',function(e){if(e.persisted)refreshNow(true)});
setInterval(function(){refreshNow()},60000);
/* light / dark switch (remembered on this device) */
function isDark(){var t=document.documentElement.getAttribute('data-theme');return t?t==='dark':!!(window.matchMedia&&matchMedia('(prefers-color-scheme: dark)').matches)}
$('bTheme').addEventListener('click',function(){var t=isDark()?'light':'dark';document.documentElement.setAttribute('data-theme',t);try{localStorage.setItem('gdTheme',t)}catch(e){}});
