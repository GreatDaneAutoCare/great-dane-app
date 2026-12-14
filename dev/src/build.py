import re
import os
HERE=os.path.dirname(os.path.abspath(__file__))
P=lambda *a: os.path.join(HERE,*a)
t=open(P('inspection.html')).read()
css=t[t.index('<style>')+7:t.index('</style>')]
a=t.index('<div id="paper"');b=t.index('<div class="modal"')
paper=t[a:b].rstrip()
assert paper.endswith('</div>');paper=paper[:-6].rstrip()
paper=paper.replace('src="data:image/png;base64,','src="data:image/png;base64,')
m=re.search(r'class="logo" alt="" src="(data:image/png;base64,[^"]+)"',paper)
LOGO=m.group(1) if m else ''
shell='''<div class="app">
<div id="vList">
  <div class="top hdr"><div class="brand"><img src="'''+LOGO+'''" alt=""><div><h1>Great Dane</h1><small>Auto Care &middot; Job Board</small></div></div><span class="tr"><button type="button" class="ib" id="bTheme" aria-label="Switch light or dark"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path class="moon" d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/><g class="sun"><circle cx="12" cy="12" r="4.5"/><path d="M12 1.5v2.5M12 20v2.5M4.6 4.6l1.8 1.8M17.6 17.6l1.8 1.8M1.5 12H4M20 12h2.5M4.6 19.4l1.8-1.8M17.6 6.4l1.8-1.8"/></g></svg></button><button type="button" class="ib" id="bRefresh" onclick="loadJobs()" aria-label="Refresh"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M23 4v6h-6"/><path d="M20.5 15a9 9 0 1 1-2.1-9.4L23 10"/></svg></button></span></div>
  <input class="search" id="search" type="search" placeholder="Search name, job number or vehicle" aria-label="Search jobs">
  <div class="seg stages" id="stages" role="tablist" aria-label="Job stage"></div>
  <button type="button" class="pri newjob" id="bNew">+ New job</button>
  <p class="hint" id="listMsg"></p>
  <div id="inbox" class="inbox" hidden></div>
  <div id="list"></div>
</div>
<div id="vJob" hidden>
  <div class="jbar"><button type="button" id="bBack" class="ib" aria-label="Back to jobs"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M15 18l-6-6 6-6"/></svg></button><div class="jt"><b id="jbName"></b><small id="jbVeh"></small></div><a class="ib" id="aCall" aria-label="Call customer"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1.9.4 1.8.7 2.7a2 2 0 0 1-.5 2.1L8 9.8a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.7.7a2 2 0 0 1 1.7 2z"/></svg></a><a class="ib" id="aText" aria-label="Text customer"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg></a><button type="button" class="ib" id="bEdit" aria-label="Edit customer details"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/></svg></button><a class="ib" id="aMap" target="_blank" rel="noopener" aria-label="Directions"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 10c0 7-9 13-9 13S3 17 3 10a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/></svg></a></div>
  <div class="tabs"><button type="button" id="bq" class="on">Quote</button><button type="button" id="bx">Parts</button><button type="button" id="bi">Inspect</button><button type="button" id="bp">Pay</button><button type="button" id="bm">Texts</button></div>
  <div class="next" id="nextBox" hidden><div class="nx"><span class="nk">Next step</span><b id="nextT"></b><small id="nextS"></small></div><button type="button" class="pri" id="nextBtn"></button></div>
  <h1 id="jTitle" style="font:900 1.4rem/1.1 var(--display);margin:14px 0 4px"></h1>
  <p class="meta" id="jSub" style="color:var(--muted);margin:0 0 4px"></p>
  <div class="cnote" id="jNote" hidden><b>Customer notes</b><span id="jNoteT"></span></div>
  <p class="status" id="jMsg" role="status"></p>
  <div id="tq" class="panel">
    <div class="meta">Requested</div><div id="qWhen"></div>
    <div id="qAddrBox" hidden><div class="meta" style="margin-top:10px">Address</div><div class="qaddr"><span id="qAddr"></span><button type="button" id="qAddrEd" class="btn sm">Edit</button></div>
      <p class="hint" id="qAddrIn" hidden></p>
      <div class="acts" id="qAddrG" hidden><button type="button" id="qAddrUse" class="btn sm">Use this address</button></div>
      <div class="qaddr" id="qAddrF" hidden><input type="text" id="qAddrV" autocomplete="off" aria-label="Full address"><button type="button" id="qAddrSv" class="btn sm pri">Save</button></div></div>
    <div class="appt" id="apptBox"><div class="meta" style="margin-top:10px">Appointment</div>
      <div class="ar"><input type="date" id="aDate" aria-label="Appointment date"><input type="time" id="aTime" step="900" aria-label="Appointment time"><select id="aDur" aria-label="How long the job takes"></select></div>
      <p class="awarn" id="aWarn" role="status"></p>
      <div class="acts" style="margin-top:6px"><button type="button" id="aSave" class="pri">Set appointment</button><button type="button" id="aClear" hidden>Clear</button></div>
      <p class="hint" id="aInfo"></p>
      <div id="altBox"><button type="button" id="altTog" class="btn sm">Their time doesn&rsquo;t work? Suggest other times</button>
        <div id="altF" hidden>
          <div class="meta" style="margin-top:10px">Other times to offer</div>
          <div class="ar alt"><input type="date" id="alt0d" aria-label="First other day"><input type="time" id="alt0t" step="900" aria-label="First other time"><button type="button" class="btn sm" id="alt0u">Book this time</button></div>
          <p class="awarn" id="alt0w" role="status"></p>
          <div class="ar alt"><input type="date" id="alt1d" aria-label="Second other day"><input type="time" id="alt1t" step="900" aria-label="Second other time"><button type="button" class="btn sm" id="alt1u">Book this time</button></div>
          <p class="awarn" id="alt1w" role="status"></p>
          <div class="acts"><a id="altSms" class="btn pri">Text these times</a><button type="button" id="altClr" class="btn sm">Clear</button></div>
          <p class="hint" id="altHint">The quote text offers these times too. When they pick one, tap Book this time.</p>
        </div></div></div>
    <div class="meta" style="margin-top:12px">Quote lines</div>
    <div id="qLines"></div>
    <div class="acts"><select id="qPick" aria-label="Add from price list"></select><button type="button" id="qAdd">Add</button></div>
    <div class="acts"><button type="button" id="qPart">+ Parts</button><button type="button" id="qLab" hidden>+ Labor</button><button type="button" id="qFee">+ $20 distance fee</button></div>
    <div class="ao" id="aoBox"><div class="aoh"><div><b>While you're in there</b><small id="aoSub">Parts and checks that go with this job</small></div><button type="button" id="aoGo" class="btn sm">Suggest</button></div>
      <p class="hint" id="aoMsg" role="status"></p><div id="aoList"></div></div>
    <div class="ao" id="scBox"><div class="aoh"><div><b>Service schedule</b><small id="scSub">What is due for this vehicle</small></div><button type="button" id="scGo" class="btn sm">Check</button></div>
      <div class="scmi"><label for="scMi">Miles now</label><input id="scMi" type="text" inputmode="numeric" autocomplete="off" placeholder="e.g. 43000"></div>
      <p class="hint" id="scMsg" role="status"></p><div id="scList"></div></div>
    <div class="qtot tx" id="qTaxRow"><span id="qTaxL">Sales tax</span><b id="qTax"></b></div><div class="qtot"><span>Total</span><b id="qTot"></b></div>
    <input id="qCost" type="hidden"><textarea id="qMsg" hidden></textarea>
    <div class="qtot prof"><span>Profit after tax, parts and Square fee</span><b id="qProf"></b></div>
    <p class="hint" id="qHint"></p>
    <div class="estbox" id="qEst"><span id="qEstS"></span> <a id="qEstL" target="_blank" rel="noopener" hidden>View</a></div>
    <div class="acts dock" style="align-items:center"><a class="btn pri" id="qSms" target="_top">Text the quote</a><label class="tick" style="margin:0"><input type="checkbox" id="qTexted"> Texted</label></div>
  </div>
  <div id="ti" hidden>
    <div class="panel noprint">
      <div class="estbox" id="iProg" style="margin-top:0"></div>
      <div class="phbar"><label class="btn pri cam"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 8h3l2-3h6l2 3h3a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1z"/><circle cx="12" cy="13.5" r="3.5"/></svg>Take photo<input type="file" accept="image/*" capture="environment" class="phIn" hidden></label><label class="btn lib">From library<input type="file" accept="image/*" multiple class="phIn" hidden></label><a class="phcount" id="phCount" href="#pg2"></a></div>
      <p class="hint phmsg" id="phMsg" role="status"></p>
      <div class="phlast" id="phLast" hidden><img id="phLastImg" alt="Last photo"><div><div class="meta">What is this photo?</div><input type="text" id="phLastCap" autocomplete="off" placeholder="Like Brake pads" aria-label="Caption for the last photo"></div></div>
      <div class="acts"><button type="button" id="bLink" class="pri">Make report</button><button type="button" id="iMiss" hidden>Show unmarked items</button><a class="btn pri" id="iSms" target="_top" hidden>Text the report</a></div>
      <p class="status" id="state" role="status"></p>
      <div id="iLinkBox" hidden><div class="meta">Report link (saved on this customer's row)</div><div class="linkline"><a id="iLink" target="_blank" rel="noopener"></a></div></div>
      <p class="hint">Everything saves on its own.</p>
    </div>
    <div class="panel noprint" id="recPanel">
      <div class="meta" style="margin-top:0">Recommendations for the customer</div>
      <div id="recRows"></div>
      <div class="estbox" id="recEst"></div>
      <div class="acts"><button type="button" id="recAdd">+ Other recommendation</button></div>
      <p class="hint">The customer approves these on their phone. Caption a photo with the item name to show it with the recommendation.</p>
    </div>
'''+paper+'''
  </div>
  <div id="tp" class="panel" hidden>
    <p class="status" id="pMsg" role="status"></p>
    <label for="pAmt">Amount paid ($)</label><input id="pAmt" type="number" inputmode="decimal">
    <label for="pParts">Parts cost ($)</label><input id="pParts" type="number" inputmode="decimal" readonly>
    <label for="pMethod">Paid by</label><select id="pMethod"><option value="online">Card online: 3.3% + 30¢</option><option value="card">Tap, dip or swipe: 2.6% + 15¢</option><option value="cash">Cash: no fee</option></select>
    <div class="qtot prof" style="font-weight:600"><span>Square fee</span><span id="pFee"></span></div>
    <div class="qtot prof"><span>Profit</span><b id="pProf"></b></div>
    <div class="ar2"><div><label for="pOdo">Odometer</label><input id="pOdo" type="text" inputmode="numeric" data-x="odo" autocomplete="off"></div><div><label for="pTag">License plate</label><input id="pTag" type="text" data-x="tag" autocomplete="off" autocapitalize="characters"></div></div>
    <div class="acts"><button type="button" id="pInv">Make invoice</button><a class="btn" id="pInvL" target="_blank" rel="noopener" hidden>View invoice</a></div>
    <p class="hint" id="pInvInfo"></p>
    <div class="acts dock" style="align-items:center;margin-top:14px"><a class="btn pri" id="pBill" target="_top">Text the bill</a><button type="button" id="pLink">Make pay link + invoice</button><a class="btn" id="pRev" target="_top" hidden>Text a review request</a><label class="tick" style="margin:0"><input type="checkbox" id="pDone"> Work done</label><label class="tick" style="margin:0"><input type="checkbox" id="pPaid"> Paid</label></div>
    <p class="hint" id="pLinkInfo"></p>
    <p class="hint" id="pHint" hidden></p>
  </div>
  <div id="tx" class="panel" hidden>
    <div class="pcard"><div class="meta">VIN</div><div id="xVin" class="vin"></div><div id="xDec" class="dec">Looking up...</div><div class="acts"><button type="button" id="xCopy">Copy VIN</button><button type="button" id="xRe" hidden>Look up again</button></div><div id="xOwn" class="hint"></div></div>
    <div id="xOilWrap">
    <div class="two"><div><label for="xWt">Oil weight (e.g. 0W-20)</label><input id="xWt" type="text" data-x="wt" autocomplete="off"></div><div><label for="xCap">Oil capacity (quarts)</label><input id="xCap" type="text" inputmode="decimal" data-x="cap" autocomplete="off"></div></div>
    <div class="acts"><a class="btn" id="xLook" target="_blank" rel="noopener">Look up oil weight and capacity</a></div>
    </div>
    <div class="meta" style="margin-top:12px">Parts for this job</div>
    <div id="xRows"></div>
    <div class="acts"><button type="button" id="xAddPart" class="btn">+ Add a part</button></div>
    <div id="xNotesW" hidden><label for="xNotes">Parts notes</label><textarea id="xNotes" data-x="notes" style="min-height:70px"></textarea></div>
    <div class="meta" style="margin-top:12px">Final parts cost</div>
    <div id="xSum" class="pcard"></div>
    <div class="meta" style="margin-top:12px">Receipts</div>
    <div id="xRec"></div>
    <div class="acts"><button type="button" id="xRecAdd" class="btn">+ Add receipt</button></div>
    <input id="xRecFile" type="file" accept="image/*" capture="environment" hidden>
    <p class="status" id="xMsg" role="status"></p>
    <p class="hint">Everything saves on its own. Type prices before tax; the total with tax goes to the Pay tab.</p>
  </div>
  <div id="tm" class="panel" hidden>
    <div id="mThread" class="thread"></div>
    <div id="mOutBox" hidden>
    <div class="mbar"><div class="seg mmode" role="group" aria-label="Message type"><button type="button" id="mModeT" class="on" aria-pressed="true">Text customer</button><button type="button" id="mModeN" aria-pressed="false">Private note</button></div>
    <select id="mTpl" aria-label="Insert a ready-made text"><option value="">Ready-made texts...</option></select></div>
    <textarea id="mOut" class="mout" style="min-height:70px" aria-label="Message" placeholder="Type a text. It goes from your business number."></textarea>
    <div class="acts"><button type="button" id="mSend" class="btn pri">Send text</button></div></div>
    <div id="mOldBox"><label for="mIn">Paste a customer reply</label>
    <textarea id="mIn" style="min-height:70px" placeholder="Paste what the customer texted you"></textarea>
    <div class="acts"><button type="button" id="mReply" class="btn">Add customer reply</button></div></div>
    <p class="status" id="mMsg" role="status"></p>
    <p class="hint" id="mHintOld">Send text opens your phone's Messages with the text filled in, and it's logged here. Paste customer replies below the thread. Tap Private note to write something only you see.</p>
    <p class="hint" id="mHintTw" hidden>Texts go from your business number. Customer replies land here on their own and you get an email. Tap Private note to write something only you see.</p>
  </div>
</div>
<div id="vSched" hidden>
  <div class="sh"><button type="button" class="ib" id="sPrev" aria-label="Previous day">&#8249;</button><div class="sd"><b id="sDay"></b><input type="date" id="sPick" aria-label="Pick a day"></div><button type="button" class="ib" id="sNext" aria-label="Next day">&#8250;</button></div>
  <div class="acts" style="margin:0 0 10px"><a class="btn pri" id="sRoute" target="_blank" rel="noopener">Start route in Google Maps</a><button type="button" id="sToday">Today</button></div>
  <div id="sList"></div>
  <h2 class="sub">Requested for this day, no time set</h2><div id="sReq"></div>
  <h2 class="sub">Parts to pick up</h2><p class="hint" id="sPartsNote"></p><div id="sParts"></div>
</div>
<div id="vNew" hidden>
  <div class="jbar"><button type="button" class="ib" id="nwBack" aria-label="Back to jobs"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M15 18l-6-6 6-6"/></svg></button><div class="jt"><b id="nwTitle">New job</b><small id="nwSub">Fill in what you have. Add the rest later.</small></div></div>
  <div class="panel">
    <label for="nwName">Customer name</label><input id="nwName" type="text" autocomplete="off" autocapitalize="words" style="margin-top:0">
    <label for="nwPhone">Mobile number</label><input id="nwPhone" type="tel" inputmode="tel" autocomplete="off" placeholder="321-555-0100">
    <label for="nwVin">VIN <span class="opt">(if you have it)</span></label><input id="nwVin" type="text" autocomplete="off" autocapitalize="characters" spellcheck="false" maxlength="17">
    <label for="nwYmm">Year, make and model <span class="opt">(if no VIN)</span></label><input id="nwYmm" type="text" autocomplete="off" placeholder="2016 Honda Odyssey">
    <label>Services</label><div class="nsvc" id="nwSvc"></div>
    <label for="nwAddr">Address <span class="opt">(if you have it)</span></label><input id="nwAddr" type="text" autocomplete="off">
    <div class="nrow" id="nwWhen"><div><label for="nwDay">Day <span class="opt">(if set)</span></label><input id="nwDay" type="date"></div><div><label for="nwHour">Time</label><select id="nwHour"><option value="any">Any time</option></select></div></div>
    <label for="nwThere">Will they be there?</label><select id="nwThere"><option value="">Not asked yet</option><option value="yes">Yes</option><option value="no">No, keys left out or car unlocked</option></select>
    <div id="nwExtra"><label for="nwNotes">Notes</label><textarea id="nwNotes" rows="3" placeholder="What they told you"></textarea>
    <label class="tick"><input type="checkbox" id="nwOwn"> They have their own parts</label></div>
    <label class="tick"><input type="checkbox" id="nwOk"> They said it's OK to text them</label>
  </div>
  <div class="acts"><button type="button" id="nwSave" class="pri">Add job</button></div>
  <p class="status" id="nwMsg" role="status"></p>
</div>
<div id="vRem" hidden>
  <h1 class="vt">Reminders</h1>
  <p class="hint">Oil change customers coming up on 6 months since their service. Tap Text reminder to send your booking link.</p>
  <div id="remList"></div>
</div>
<div id="vPrices" hidden>
  <h1 style="font:900 1.4rem/1.1 var(--display);margin:4px 0">Price list</h1>
  <p class="hint">These are the prices the quote builder offers. Change a price here and new quotes use it. Saved quotes keep their own prices.</p>
  <div id="prRows" class="panel"></div>
  <div class="acts"><button type="button" id="prAdd">+ Add item</button><button type="button" id="prSave" class="pri">Save prices</button></div>
  <p class="status" id="prMsg" role="status"></p>
</div>
<nav class="bnav" id="bnav"><button type="button" id="nJobs" class="on"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/></svg><span>Jobs</span></button><button type="button" id="nSched"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg><span>Schedule</span></button><button type="button" id="nRem"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.7 21a2 2 0 0 1-3.4 0"/></svg><span>Reminders</span></button><button type="button" id="bPrices"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20.6 13.4l-7.2 7.2a2 2 0 0 1-2.8 0L2 12V2h10l8.6 8.6a2 2 0 0 1 0 2.8z"/><circle cx="7" cy="7" r="1.5"/></svg><span>Prices</span></button><!--NAVSET--></nav>
<div id="twSheet" class="twsheet" hidden role="dialog" aria-modal="true" aria-labelledby="twTo"><div class="twbox">
  <b id="twTo"></b>
  <textarea id="twMsg"></textarea>
  <p class="status" id="twErr" role="status"></p>
  <div class="acts"><button type="button" id="twGo" class="btn pri">Send text</button><button type="button" id="twNo" class="btn">Cancel</button></div>
  <a id="twPhone" class="twalt" target="_top">Send from my phone instead</a>
</div></div>
</div>
'''
head='''<!DOCTYPE html><html><head><base target="_top"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Great Dane Auto Care</title>
<script>/* theme: saved choice, else dark on a computer, else follow the phone */(function(){var t='';try{t=localStorage.getItem('gdTheme')||''}catch(e){}if(!t&&window.matchMedia&&matchMedia('(hover:hover) and (pointer:fine)').matches)t='dark';if(t==='dark'||t==='light')document.documentElement.setAttribute('data-theme',t)})()</script>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Bitter:wght@900&family=Montserrat:wght@400;600;700&display=swap">
<style>'''+css+open(P('shell_css.txt')).read()+'''</style></head><body>
'''
tail='''
<script src="https://cdnjs.cloudflare.com/ajax/libs/html2canvas/1.4.1/html2canvas.min.js"></script>
<script src="https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js"></script>
<script>
'''+open(P('app.js')).read()+'''
</script></body></html>'''
open(P('..','apps-script','Index.html'),'w').write(head+shell+tail)
print(len(head+shell+tail))
