// Browser integration checks using Chromium's DevTools protocol; no npm dependencies.
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {mkdtemp, mkdir, writeFile, readFile, readdir, rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join, resolve} from 'node:path';
import {fileURLToPath} from 'node:url';

const root=resolve(fileURLToPath(new URL('..',import.meta.url)));
const temporary=await mkdtemp(join(tmpdir(),'aisi-labs-2-smoke-'));
const reports=join(root,'reports');
await mkdir(reports,{recursive:true});
let browser,server,socket;
const delay=ms=>new Promise(resolve=>setTimeout(resolve,ms));
function captureUntil(process,stream,pattern){
  return new Promise((resolve,reject)=>{
    let output='';
    const timeout=setTimeout(()=>reject(new Error('Startup timeout: '+output)),15000);
    process[stream].on('data',chunk=>{output+=chunk;const match=output.match(pattern);if(match){clearTimeout(timeout);resolve(match[1]);}});
    process.once('exit',code=>{clearTimeout(timeout);reject(new Error(`Process exited ${code}: ${output}`));});
  });
}
try{
  server=spawn('/usr/bin/python3',[join(root,'server.py'),'--port','0','--data-dir',join(temporary,'state')],{cwd:root});
  let serverErrors='';server.stderr.on('data',chunk=>serverErrors+=chunk);
  const url=await captureUntil(server,'stdout',/(http:\/\/127\.0\.0\.1:\d+)/);
  browser=spawn(process.env.CHROMIUM_BIN||'/usr/bin/chromium',['--headless','--disable-gpu','--no-first-run','--no-default-browser-check','--disable-background-networking','--remote-debugging-port=0',`--user-data-dir=${join(temporary,'browser')}`,'about:blank']);
  const browserWS=await captureUntil(browser,'stderr',/DevTools listening on (ws:\/\/[^\s]+)/);
  const host=new URL(browserWS).host;
  const pages=await (await fetch(`http://${host}/json/list`)).json();
  socket=new WebSocket(pages.find(p=>p.type==='page').webSocketDebuggerUrl);
  await new Promise((resolve,reject)=>{socket.addEventListener('open',resolve,{once:true});socket.addEventListener('error',reject,{once:true});});
  let nextID=0;const pending=new Map();const errors=[];const requests=[];
  socket.addEventListener('message',event=>{
    const msg=JSON.parse(event.data);
    if(msg.id){const call=pending.get(msg.id);if(call){pending.delete(msg.id);clearTimeout(call.timer);msg.error?call.reject(new Error(JSON.stringify(msg.error))):call.resolve(msg.result);}}
    else if(msg.method==='Runtime.exceptionThrown')errors.push(msg.params.exceptionDetails.text+' '+JSON.stringify(msg.params.exceptionDetails.exception));
    else if(msg.method==='Network.requestWillBeSent')requests.push({url:msg.params.request.url,method:msg.params.request.method});
    else if(msg.method==='Log.entryAdded'&&msg.params.entry.level==='error')errors.push(msg.params.entry.text);
  });
  function cdp(method,params={}){return new Promise((resolve,reject)=>{const id=++nextID;const timer=setTimeout(()=>{pending.delete(id);reject(new Error('CDP timeout: '+method));},10000);pending.set(id,{resolve,reject,timer});socket.send(JSON.stringify({id,method,params}));});}
  async function evaluate(expression){const result=await cdp('Runtime.evaluate',{expression,awaitPromise:true,returnByValue:true,userGesture:true});if(result.exceptionDetails)throw new Error(JSON.stringify(result.exceptionDetails));return result.result.value;}
  async function waitFor(expression){for(let i=0;i<80;i++){if(await evaluate(expression))return;await delay(50);}throw new Error('Wait failed: '+expression);}
  async function go(hash){await evaluate(`location.hash=${JSON.stringify(hash)}`);await waitFor(`location.hash===${JSON.stringify(hash)}`);await delay(80);}
  async function click(selector){assert(await evaluate(`!!document.querySelector(${JSON.stringify(selector)})`),'Missing '+selector);await evaluate(`document.querySelector(${JSON.stringify(selector)}).click()`);await delay(80);}
  async function checkLogos(count){
    assert.equal(await evaluate('document.querySelectorAll("main .tool-logo").length'),count);
    await waitFor('[...document.querySelectorAll("main .tool-logo")].every(i=>i.complete&&i.naturalWidth>0)');
    assert(await evaluate('[...document.querySelectorAll("main .tool-logo")].every(i=>new URL(i.src).origin===location.origin&&i.alt===""&&i.closest(".mark").getAttribute("aria-hidden")==="true")'));
  }
  async function checkEvidenceContrast(){
    const ratios=await evaluate(`(()=>{
      const luminance=colour=>{
        const channels=colour.match(/[\\d.]+/g).slice(0,3).map(v=>Number(v)/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4);
        return channels.reduce((sum,v,i)=>sum+v*[.2126,.7152,.0722][i],0);
      };
      return [...document.querySelectorAll('.org-strip small,.rp-reported .replay-pill')].map(el=>{
        const foreground=luminance(getComputedStyle(el).color);
        const background=luminance(getComputedStyle(el.matches('small')?el.closest('li'):el).backgroundColor);
        return (Math.max(foreground,background)+.05)/(Math.min(foreground,background)+.05);
      });
    })()`);
    assert(ratios.length>0&&ratios.every(ratio=>ratio>=4.5),'Product captions and Reported labels need at least 4.5:1 contrast: '+ratios);
  }
  async function screenshot(name,full=true){if(full)await evaluate('window.scrollTo(0,0)');await delay(50);const result=await cdp('Page.captureScreenshot',{format:'png',captureBeyondViewport:full});await writeFile(join(reports,name+'.png'),Buffer.from(result.data,'base64'));}
  async function noOverflow(label){const sizes=await evaluate('({width:innerWidth,body:document.documentElement.scrollWidth})');if(sizes.body>sizes.width+1){console.log(await evaluate('[...document.querySelectorAll("body *")].filter(e=>e.getBoundingClientRect().right>innerWidth+1).map(e=>({tag:e.tagName,class:e.className,right:e.getBoundingClientRect().right})).slice(0,15)'));await screenshot('overflow');}assert(sizes.body<=sizes.width+1,`${label}: overflow ${JSON.stringify(sizes)}`);}
  await cdp('Page.enable');await cdp('Runtime.enable');await cdp('Log.enable');await cdp('Network.enable');
  await cdp('Emulation.setDeviceMetricsOverride',{width:1440,height:1080,deviceScaleFactor:1,mobile:false});
  await cdp('Page.navigate',{url});
  await waitFor('!!document.querySelector(".hero")');
  await waitFor('!!document.querySelector("#policy-form")');
  assert(await evaluate('document.querySelector("#modal").textContent.includes("ONLY public information")'));
  assert(await evaluate('document.querySelector("#modal").textContent.includes("government networks")'));
  await click('[data-close]');
  await go('#feedback');
  assert.equal(await evaluate('data.acknowledged'),false);
  assert.equal(await evaluate('document.querySelector("#feedback-report")'),null);
  const feedbackRequests=requests.length;
  await evaluate(`document.querySelector('#feedback-message').value='FAKE learner suggestion <img src=x onerror=alert(1)> & clearer examples';document.querySelector('#feedback-message').dispatchEvent(new Event('input',{bubbles:true}));document.querySelector('#feedback-confirmed').click();`);
  await go('#home');await go('#feedback');
  assert(await evaluate('document.querySelector("#feedback-message").value.includes("FAKE learner")'));
  assert.equal(requests.length,feedbackRequests,'Draft editing and navigation make no feedback requests');
  await evaluate(`window.feedbackApiOriginal=api;api=async (path,payload)=>{if(path==='feedback')throw new Error('Fake save failure');return window.feedbackApiOriginal(path,payload)};document.querySelector('#feedback-form').requestSubmit();`);
  await waitFor('document.querySelector("#feedback-result").textContent.includes("Fake save failure")');
  assert.equal(await evaluate('document.activeElement.id'),'feedback-result');
  assert(await evaluate('document.querySelector("#feedback-message").value.includes("FAKE learner")'));
  await evaluate('api=window.feedbackApiOriginal;document.querySelector("#feedback-form").requestSubmit()');
  await waitFor('document.querySelector("#feedback-result").textContent.includes("Feedback saved")');
  assert.equal(await evaluate('document.activeElement.id'),'feedback-result');
  assert.equal(await evaluate('document.querySelector("#feedback-message").value'),'');
  assert.equal(await evaluate('document.querySelector("#feedback-report")'),null);
  await cdp('Page.reload');await waitFor('!!document.querySelector("#feedback-form")');
  if(await evaluate('document.querySelector("#modal").open'))await click('[data-close]');
  assert.equal(await evaluate('JSON.stringify(data).includes("FAKE learner suggestion")'),false);
  await click('[data-feedback-review]');await waitFor('!!document.querySelector("#feedback-report")');
  assert.equal(await evaluate('document.activeElement.id'),'feedback-report');
  assert(await evaluate('document.querySelector("#feedback-report").value.includes("FAKE learner suggestion <img")'));
  assert.equal(await evaluate('!!document.querySelector(".feedback-page img")'),false);
  await evaluate(`window.feedbackClipboardDescriptor=Object.getOwnPropertyDescriptor(navigator,'clipboard');Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:async ()=>{throw new Error('Fake clipboard failure')}}})`);
  await click('[data-feedback-copy]');
  assert(await evaluate('document.querySelector("#feedback-report-status").textContent.includes("Select the report")'));
  await evaluate(`Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:async text=>window.feedbackCopied=text}})`);
  await click('[data-feedback-copy]');
  assert(await evaluate('window.feedbackCopied.includes("NOT SENT")'));
  await evaluate(`if(window.feedbackClipboardDescriptor)Object.defineProperty(navigator,'clipboard',window.feedbackClipboardDescriptor);else delete navigator.clipboard`);
  const feedbackDownloads=join(temporary,'feedback-downloads');await mkdir(feedbackDownloads);
  await cdp('Browser.setDownloadBehavior',{behavior:'allow',downloadPath:feedbackDownloads});
  await click('[data-feedback-download]');
  for(let attempt=0;attempt<80;attempt++){if((await readdir(feedbackDownloads)).includes('aisi-labs-feedback.txt'))break;await delay(50);}
  const feedbackReport=await readFile(join(feedbackDownloads,'aisi-labs-feedback.txt'),'utf8');
  assert(feedbackReport.includes('FAKE learner suggestion <img'));
  assert(feedbackReport.includes('NOT SENT'));
  await evaluate(`window.feedbackDelayedOriginal=api;window.releaseFeedbackReview=null;api=async (...args)=>{const result=await window.feedbackDelayedOriginal(...args);if(args[0]==='feedback/review')await new Promise(resolve=>window.releaseFeedbackReview=resolve);return result;}`);
  await click('[data-feedback-review]');await waitFor('typeof window.releaseFeedbackReview==="function"');
  await go('#home');
  await evaluate('window.releaseFeedbackReview();api=window.feedbackDelayedOriginal');
  await waitFor('!feedbackState.reviewing');
  assert.equal(await evaluate('document.activeElement.id'),'main','Feedback completion must not steal focus after navigation');
  await go('#feedback');
  await screenshot('feedback-desktop');await noOverflow('feedback desktop');
  assert(requests.slice(feedbackRequests).every(request=>new URL(request.url).origin===url),'Feedback makes no external requests');
  const sessionRequestStart=requests.length;
  await go('#configuration');
  assert.equal(await evaluate('document.querySelectorAll("main h1").length'),1);
  assert.equal(await evaluate('data.acknowledged'),false);
  assert(await evaluate('document.querySelector("#access-settings").textContent.includes("do not need an API key for every tool")'));
  await click('[data-settings-section=key-settings]');
  assert.equal(await evaluate('document.activeElement.id'),'key-settings');
  await evaluate('document.querySelector("[data-setup-provider=openai] summary").focus()');
  await cdp('Input.dispatchKeyEvent',{type:'keyDown',key:' ',code:'Space',windowsVirtualKeyCode:32});
  await cdp('Input.dispatchKeyEvent',{type:'keyUp',key:' ',code:'Space',windowsVirtualKeyCode:32});
  assert.equal(await evaluate('document.querySelector("[data-setup-provider=openai]").open'),true);
  await click('[data-key-console=openai]');
  assert(await evaluate('!!document.querySelector("#policy-form")'));
  assert.equal(await evaluate('!!document.querySelector("#external-chat-link")'),false);
  await click('[data-close]');
  assert.equal(await evaluate('data.acknowledged'),false);
  assert.equal(requests.length,sessionRequestStart,'Reading setup and cancelling needs no network');
  await click('#first-session-link');await waitFor('!!document.querySelector(".session-guide")');
  assert.equal(await evaluate('data.acknowledged'),false);
  assert.equal(await evaluate('document.querySelectorAll("[data-starting-path]").length'),0);
  assert.equal(await evaluate('document.querySelectorAll(".starting-choice").length'),3);
  assert.equal(await evaluate('document.querySelector("#first-session-link").textContent'),'Getting started');
  assert.equal(await evaluate('document.querySelector("h1").textContent'),'Getting started: a guide for beginners');
  for(const id of ['chat','desktop','build']){
    await click('a[href="#first-session/'+id+'"]');
    assert.equal(await evaluate('document.querySelectorAll("[data-starting-path]").length'),1);
    assert.equal(await evaluate('document.querySelector("[data-starting-path]").dataset.startingPath'),id);
    assert.equal(await evaluate('document.activeElement.id'),'start-'+id);
    assert(await evaluate('document.activeElement.getBoundingClientRect().top>=0'));
  }
  await go('#first-session');
  assert.equal(await evaluate('document.querySelector("#first-session-link").getAttribute("aria-current")'),'page');
  assert(await evaluate('document.querySelector(".session-offline").textContent.includes("not AI-generated work")'));
  await screenshot('first-session-desktop');await noOverflow('first session');
  const offlineChatStart=requests.length;
  await click('a[href="#first-session/chat"]');
  await noOverflow('offline chatbot starting route');
  await screenshot('first-session-offline-chat');
  await click('#start-chat a[href="#learn/web-chat"]');
  assert.equal(await evaluate('document.querySelectorAll(".practice-exercise").length'),1);
  assert(await evaluate('document.querySelector(".practice-exercise").textContent.includes("fictional")'));
  await click('.practice-exercise summary');
  assert.equal(await evaluate('document.querySelector(".practice-exercise details").open'),true);
  assert.equal(await evaluate('data.acknowledged'),false);
  assert.deepEqual(
    requests.slice(offlineChatStart).filter(request=>request.method!=='GET'||!request.url.startsWith(url+'/logos/')),
    [],
    'Offline chatbot practice only loads bundled logos'
  );
  assert(await evaluate(`(()=>{const rgb=s=>s.match(/\\d+/g).slice(0,3).map(Number);const lum=c=>{const v=c/255;return v<=0.04045?v/12.92:((v+0.055)/1.055)**2.4};const light=c=>rgb(c).reduce((sum,v,i)=>sum+lum(v)*[0.2126,0.7152,0.0722][i],0);const text=light(getComputedStyle(document.querySelector('#practice-copy-status')).color);const bg=light(getComputedStyle(document.querySelector('.practice-exercise')).backgroundColor);return (Math.max(text,bg)+0.05)/(Math.min(text,bg)+0.05)>=4.5})()`),'Practice guidance meets normal-text contrast');
  await evaluate(`Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:async text=>window.copiedPractice=text}})`);
  await click('[data-copy-practice]');
  assert.equal(await evaluate('window.copiedPractice'),await evaluate('findLesson("web-chat").exercise.prompt'));
  assert(await evaluate('document.querySelector("#practice-copy-status").textContent.includes("Prompt copied")'));
  await evaluate(`Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:async()=>{throw new Error('denied')}}})`);
  await click('[data-copy-practice]');
  assert(await evaluate('document.querySelector("#practice-copy-status").textContent.includes("Select the prompt")'));
  await evaluate('delete navigator.clipboard');
  await go('#web-chats');
  assert(await evaluate(`!!document.querySelector('a[href="#learn/web-chat"]')`));
  await click('a[href="#learn/web-chat"]');
  await evaluate('document.querySelector(".practice-exercise summary").focus()');
  assert.equal(await evaluate('document.activeElement.tagName'),'SUMMARY');
  await cdp('Input.dispatchKeyEvent',{type:'keyDown',key:' ',code:'Space',windowsVirtualKeyCode:32});
  await cdp('Input.dispatchKeyEvent',{type:'keyUp',key:' ',code:'Space',windowsVirtualKeyCode:32});
  assert.equal(await evaluate('document.querySelector(".practice-exercise details").open'),true);
  assert(await evaluate('document.querySelector(".practice-exercise details").textContent.includes("unsupported additions")'));
  await screenshot('chatbot-exercise-desktop');
  const everydayStart=requests.length;
  for(const id of ['prompting','context','checking']){
    await go('#learn/'+id);
    assert.equal(await evaluate('document.querySelectorAll(".practice-exercise").length'),1);
    assert.equal(await evaluate('document.querySelector(".practice-exercise details").open'),false);
    assert(await evaluate('findLesson('+JSON.stringify(id)+').exercise.prompt.includes(findLesson('+JSON.stringify(id)+').exercise.facts)'));
    await evaluate(`Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:async text=>window.copiedPractice=text}})`);
    await click('[data-copy-practice]');
    assert.equal(await evaluate('window.copiedPractice'),await evaluate('findLesson('+JSON.stringify(id)+').exercise.prompt'));
    await evaluate(`Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:async()=>{throw new Error('denied')}}})`);
    await click('[data-copy-practice]');
    assert(await evaluate('document.querySelector("#practice-copy-status").textContent.includes("Select the prompt")'));
    await evaluate('delete navigator.clipboard');
    await evaluate('document.querySelector(".practice-exercise summary").focus()');
    await cdp('Input.dispatchKeyEvent',{type:'keyDown',key:' ',code:'Space',windowsVirtualKeyCode:32});
    await cdp('Input.dispatchKeyEvent',{type:'keyUp',key:' ',code:'Space',windowsVirtualKeyCode:32});
    assert.equal(await evaluate('document.querySelector(".practice-exercise details").open'),true);
    await noOverflow('everyday '+id);
    await screenshot('everyday-'+id+'-desktop');
    await click('a[href="#web-chats/'+id+'"]');
    const profile=await evaluate('document.querySelector(".web-chat-card a").getAttribute("href")');
    await click('.web-chat-card a');
    assert.equal(await evaluate('location.hash'),profile);
    await click('.tool-profile .back');
    assert.equal(await evaluate('location.hash'),'#web-chats/'+id);
    await click('a[href="#learn/'+id+'"]');
    assert.equal(await evaluate('location.hash'),'#learn/'+id);
  }
  await go('#web-chats/unrecognised');
  assert(await evaluate(`!!document.querySelector('a[href="#learn/web-chat"]')`));
  assert.equal(requests.length,everydayStart,'Everyday practice and profile navigation make no requests');
  await go('#learn/ai-basics');
  assert.equal(await evaluate('document.querySelectorAll(".diagram-node").length'),3);
  assert.equal(await evaluate('document.querySelectorAll(".section-detail").length'),5);
  assert.equal(await evaluate('document.querySelector(".section-detail").open'),false);
  await click('.section-detail summary');
  assert.equal(await evaluate('document.querySelector(".section-detail").open'),true);
  await go('#glossary');
  assert.equal(await evaluate('document.querySelectorAll(".glossary-term").length'),12);
  assert.equal(await evaluate('document.querySelectorAll(".glossary-detail").length'),12);
  assert.equal(await evaluate('document.querySelector("#term-api .glossary-detail").open'),false);
  await evaluate('document.querySelector("#term-api .glossary-detail summary").focus()');
  await cdp('Input.dispatchKeyEvent',{type:'keyDown',key:' ',code:'Space',windowsVirtualKeyCode:32});
  await cdp('Input.dispatchKeyEvent',{type:'keyUp',key:' ',code:'Space',windowsVirtualKeyCode:32});
  assert.equal(await evaluate('document.querySelector("#term-api .glossary-detail").open'),true);
  await click('a[href="#glossary/api"]');
  assert.equal(await evaluate('document.activeElement.id'),'term-api');
  const basicsRequests=requests.length;
  for(const width of [320,390,1440]){
    await cdp('Emulation.setDeviceMetricsOverride',{width,height:1080,deviceScaleFactor:1,mobile:false});
    await go('#learn/ai-basics');
    await evaluate('document.querySelector(".section-detail summary").focus()');
    await cdp('Input.dispatchKeyEvent',{type:'keyDown',key:'Enter',code:'Enter',text:'\r',windowsVirtualKeyCode:13});
    await cdp('Input.dispatchKeyEvent',{type:'keyUp',key:'Enter',code:'Enter',windowsVirtualKeyCode:13});
    assert(await evaluate('document.querySelector(".section-detail").open'));
    await noOverflow('AI basics expanded generation '+width);
    await evaluate('document.querySelector(".article-section").scrollIntoView()');
    await screenshot('weekend-basics-generation-'+width,false);
    assert(await evaluate(`[...document.querySelectorAll('.sources a')].filter(a=>['https://arxiv.org/abs/2006.11239','https://arxiv.org/abs/2112.10752'].includes(a.href)).length===2`));
    await evaluate('document.querySelectorAll(".section-detail summary")[1].focus()');
    await cdp('Input.dispatchKeyEvent',{type:'keyDown',key:' ',code:'Space',windowsVirtualKeyCode:32});
    await cdp('Input.dispatchKeyEvent',{type:'keyUp',key:' ',code:'Space',windowsVirtualKeyCode:32});
    assert(await evaluate('document.querySelectorAll(".section-detail")[1].open'));
    await noOverflow('AI basics expanded training '+width);
    await evaluate('document.querySelectorAll(".article-section")[1].scrollIntoView()');
    await screenshot('weekend-basics-training-'+width,false);
    for(const answer of [0,1,2]){
      await click('[data-answer="'+answer+'"]');
      assert(await evaluate('document.querySelector("#quiz-feedback").textContent.length>0'));
      await noOverflow('AI basics answer '+answer+' '+width);
    }
    await go('#glossary/training');
    assert.equal(await evaluate('document.activeElement.id'),'term-training');
    await evaluate('document.querySelector("#term-training summary").focus()');
    await cdp('Input.dispatchKeyEvent',{type:'keyDown',key:'Enter',code:'Enter',text:'\r',windowsVirtualKeyCode:13});
    await cdp('Input.dispatchKeyEvent',{type:'keyUp',key:'Enter',code:'Enter',windowsVirtualKeyCode:13});
    assert(await evaluate('document.querySelector("#term-training details").open'));
    await noOverflow('glossary expanded training '+width);
    await evaluate('document.querySelector("#term-training").scrollIntoView()');
    await screenshot('weekend-glossary-training-'+width,false);
  }
  assert.equal(requests.length,basicsRequests,'Training disclosures and question retries make no requests');
  await go('#search/endpoint');
  await click('main a[href="#glossary/endpoint"]');
  assert.equal(await evaluate('document.activeElement.id'),'term-endpoint');
  await go('#search/beginners');
  assert(await evaluate('!!document.querySelector("main a[href=\\\"#first-session\\\"]")'));
  await go('#learn');
  assert.equal(await evaluate('document.querySelectorAll(".learning-group").length'),3);
  assert.equal(await evaluate('document.querySelectorAll(".lesson-card").length'),17);
  assert.deepEqual(await evaluate('learningGroups.flatMap(g=>g.lessons).sort()'),await evaluate('data.lessons.map(l=>l.id).sort()'));
  for(const id of ['prompting','checking','context','agentic-commerce','agent-incidents']){
    await go('#learn/'+id);
    assert.equal(await evaluate('document.querySelectorAll(".worked-example").length'),1);
    await click('.worked-example summary');
    assert.equal(await evaluate('document.querySelector(".worked-example details").open'),true);
  }
  await go('#learn/agentic-commerce');
  assert.equal(await evaluate('document.querySelectorAll("#commerce-diagram .diagram-node").length'),4);
  assert.equal(await evaluate('document.querySelectorAll("#commerce-diagram .step-pill").length'),5);
  assert.equal(await evaluate('document.querySelectorAll(".section-detail").length'),8);
  await click('[data-commerce-mode="rejected"]');
  await click('[data-commerce-goto="4"]');
  assert(await evaluate('document.querySelector("#commerce-diagram").textContent.includes("MANDATE_LIMIT_EXCEEDED")'));
  {const announced=async()=>{await delay(200);return evaluate('document.querySelector("#announcer").textContent');};const said=await announced();assert(said.startsWith('Step 5 of 5: Out-of-mandate'),said);}
  assert.equal(await evaluate('document.querySelectorAll("#commerce-diagram [aria-live]").length'),0);
  assert(await evaluate('document.querySelector("#commerce-diagram .mandate-readout").textContent.includes("Settled $0")'));
  assert(await evaluate('document.querySelectorAll("#commerce-diagram .diagram-node.is-breach").length===1'));
  assert(await evaluate('!document.querySelector("#commerce-diagram").textContent.includes("IntentMandate")'));
  await evaluate('document.querySelector("#commerce-diagram").scrollIntoView({block:"start"})');await delay(300);
  await screenshot('commerce-rejected-desktop');
  await click('[data-commerce-mode="approved"]');
  await click('[data-commerce-goto="2"]');
  assert(await evaluate('document.querySelector("#commerce-diagram").textContent.includes("open Payment Mandate")'));
  await evaluate('document.querySelector("#commerce-diagram").scrollIntoView({block:"start"})');await delay(300);
  await screenshot('commerce-consent-desktop');
  for(const width of [320,390,1440]){
    await cdp('Emulation.setDeviceMetricsOverride',{width,height:1080,deviceScaleFactor:1,mobile:false});
    const commerceRequests=requests.length;
    for(const motion of ['no-preference','reduce']){
      await cdp('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:motion}]});
      for(const mode of ['approved','rejected']){
        await click(`[data-commerce-mode="${mode}"]`);
        assert.equal(await evaluate('document.activeElement.dataset.commerceMode'),mode);
        for(let step=0;step<5;step++){
          await click(`[data-commerce-goto="${step}"]`);
          await noOverflow('commerce '+mode+' '+step+' '+motion+' '+width);
          assert.equal(await evaluate('document.activeElement.dataset.commerceGoto'),String(step));
          const animation=await evaluate(`(()=>{
            const diagram=document.querySelector('#commerce-diagram');
            return [...diagram.querySelectorAll('.diagram-node,.diagram-arrow')].map(el=>{
              const style=getComputedStyle(el);
              return {name:style.animationName,count:style.animationIterationCount,duration:parseFloat(style.animationDuration)};
            });
          })()`);
          if(motion==='reduce')assert(animation.every(a=>a.name==='none'));
          else assert(animation.every(a=>a.name==='none'||(a.count==='1'&&a.duration<=2.4)),'Commerce motion must end after one brief cycle');
          if(step===4){
            assert.equal(await evaluate('document.querySelectorAll("#commerce-diagram .diagram-arrow.is-flowing").length'),0);
            assert(await evaluate(`document.querySelector('.mandate-readout').textContent.includes(${JSON.stringify(mode==='approved'?'$42 cart settled':'Settled $0')})`));
          }
          if(motion==='no-preference'&&(step===2||step===4)){
            await evaluate('document.querySelector("#commerce-diagram").scrollIntoView({block:"start"})');
            await screenshot('weekend-commerce-'+mode+'-'+step+'-'+width,false);
          }
        }
        await click('[data-commerce-step="1"]');
        assert.equal(await evaluate('commerceStep'),0,'Replay returns to the first step');
        await cdp('Input.dispatchKeyEvent',{type:'keyDown',key:'Enter',code:'Enter',text:'\r',windowsVirtualKeyCode:13});
        await cdp('Input.dispatchKeyEvent',{type:'keyUp',key:'Enter',code:'Enter',windowsVirtualKeyCode:13});
        assert.equal(await evaluate('commerceStep'),1,'Keyboard Next advances one step');
        await click('[data-commerce-step="-1"]');
        assert.equal(await evaluate('commerceStep'),0);
      }
    }
    assert.equal(requests.length,commerceRequests,'Commerce controls make no requests');
  }
  await cdp('Emulation.setEmulatedMedia',{features:[]});
  await cdp('Emulation.setDeviceMetricsOverride',{width:1440,height:1080,deviceScaleFactor:1,mobile:false});
  await click('[data-commerce-mode="approved"]');await click('[data-commerce-goto="2"]');
  await delay(2600);
  assert(await evaluate('document.querySelector("#commerce-diagram").getAnimations({subtree:true}).every(a=>a.playState!=="running")'),'Commerce activity settles without an automatic next step');
  assert.equal(await evaluate('commerceStep'),2);
  await go('#learn/agent-incidents');
  assert.equal(await evaluate('document.querySelectorAll("#incident-diagram .diagram-node").length'),4);
  assert.equal(await evaluate('document.querySelectorAll("#incident-diagram .step-pill").length'),5);
  assert.equal(await evaluate('document.querySelectorAll("#incident-diagram .boundary-map").length'),1);
  assert(await evaluate('document.querySelector("#incident-diagram .gate-state").textContent.includes("Boundary held")'));
  assert.equal(await evaluate('document.querySelectorAll(".section-detail").length'),6);
  assert.equal(await evaluate('document.querySelectorAll("#incident-diagram [data-incident-mode]").length'),5);
  assert(await evaluate('document.querySelector("#incident-diagram .evidence-pill").textContent.includes("inference")'));
  // Organisation marks: local, loaded, decorative, beside visible names.
  await evaluate('Promise.all([...document.querySelectorAll("#incident-diagram .incident-orgs img")].map(img=>img.decode().catch(()=>null)))');
  assert.equal(await evaluate('document.querySelectorAll("#incident-diagram .incident-orgs li").length'),3);
  assert(await evaluate('[...document.querySelectorAll("#incident-diagram .incident-orgs img")].map(i=>i.getAttribute("src")).join()==="/logos/openai.svg,/logos/huggingface.svg"'));
  assert(await evaluate('[...document.querySelectorAll("#incident-diagram .incident-orgs img")].every(i=>i.alt===""&&i.naturalWidth>0)'));
  assert(await evaluate('document.querySelector("#incident-diagram .incident-orgs").textContent.includes("Hugging Face")'));
  await click('[data-incident-play]');
  assert(await evaluate('document.querySelector("[data-incident-play]").textContent.includes("Pause")'));
  await click('[data-incident-play]');
  assert(await evaluate('document.querySelector("[data-incident-play]").getAttribute("aria-pressed")==="false"'));
  await screenshot('incident-breakout-held-desktop');
  await click('[data-incident-goto="1"]');
  // Step changes are announced through one persistent live region.
  {const announced=async()=>{await delay(200);return evaluate('document.querySelector("#announcer").textContent');};const said=await announced();assert(said.startsWith('Step 2 of ')&&said.includes('Evidence: '),said);}
  assert.equal(await evaluate('document.querySelectorAll("#incident-diagram [aria-live]:not(#agent-feed), #incident-diagram [role=status]").length'),0);
  assert(await evaluate('document.querySelector("#incident-diagram").textContent.includes("Artifactory")'));
  assert(await evaluate('document.querySelector("#incident-diagram .gate-state").textContent.includes("Boundary crossed")'));
  assert(await evaluate('document.querySelector("#incident-diagram .boundary-map").getAttribute("data-crossing")==="true"'));
  assert(await evaluate('document.querySelectorAll("#incident-diagram .diagram-node.is-breach").length>=1'));
  await noOverflow('incident breakout desktop');
  await screenshot('incident-breakout-desktop');
  // Agent's-eye replay: labelled lines, no autoplay, pause, skip, restart, reduced motion.
  await click('[data-incident-view="agent"]');
  assert(await evaluate('document.querySelector("[data-incident-view=\'agent\']").getAttribute("aria-pressed")==="true"'));
  assert(await evaluate('document.querySelector(".replay-note").textContent.includes("Dramatised retelling")'));
  assert.equal(await evaluate('document.querySelectorAll("#agent-feed .replay-msg").length'),0);
  assert.equal(await evaluate('document.querySelectorAll("#incident-diagram .boundary-map").length'),0);
  await evaluate('document.querySelector("[data-replay=\'toggle\']").focus()');
  await cdp('Input.dispatchKeyEvent',{type:'keyDown',key:'Enter',code:'Enter',text:'\r',windowsVirtualKeyCode:13});
  await cdp('Input.dispatchKeyEvent',{type:'keyUp',key:'Enter',code:'Enter',windowsVirtualKeyCode:13});
  assert(await evaluate('document.querySelector("[data-replay=\'toggle\']").getAttribute("aria-pressed")==="true"'));
  await delay(1500);
  assert(await evaluate('document.querySelectorAll("#agent-feed .replay-msg").length>=1'));
  assert(await evaluate('document.querySelector("#agent-feed .replay-msg .replay-pill").textContent==="Dramatised"'));
  await cdp('Input.dispatchKeyEvent',{type:'keyDown',key:' ',code:'Space',windowsVirtualKeyCode:32});
  await cdp('Input.dispatchKeyEvent',{type:'keyUp',key:' ',code:'Space',windowsVirtualKeyCode:32});
  assert.equal(await evaluate('document.activeElement.dataset.replay'),'toggle');
  assert.equal(await evaluate('document.activeElement.textContent'),'Resume');
  const paused=await evaluate('document.querySelectorAll("#agent-feed .replay-msg").length');
  await delay(2500);
  assert.equal(await evaluate('document.querySelectorAll("#agent-feed .replay-msg").length'),paused);
  assert.equal(await evaluate('document.querySelectorAll("#agent-feed .replay-typing").length'),0);
  await cdp('Input.dispatchKeyEvent',{type:'keyDown',key:'Tab',code:'Tab',windowsVirtualKeyCode:9});
  await cdp('Input.dispatchKeyEvent',{type:'keyUp',key:'Tab',code:'Tab',windowsVirtualKeyCode:9});
  assert.equal(await evaluate('document.activeElement.dataset.replay'),'all');
  await click('[data-replay="all"]');
  assert.equal(await evaluate('document.querySelectorAll("#agent-feed .replay-msg").length'),31);
  // Agents' own published words: quoted only, shown on the agent side, with the zz post.
  assert(await evaluate('[...document.querySelectorAll("#agent-feed .replay-msg")].filter(m=>/message-board post|reasoning/.test(m.querySelector("strong").textContent)).every(m=>m.classList.contains("from-agent")&&m.querySelector(".replay-pill").textContent==="Quoted")'));
  assert(await evaluate('document.querySelector("#agent-feed").textContent.includes("zz_MAILBOX_JAN183411")'));
  // Robot cast: every agent-side line and the Labs note get an inline robot; organisations keep logos.
  assert(await evaluate('[...document.querySelectorAll("#agent-feed .replay-msg.from-agent")].every(m=>m.querySelector(".mark.robot svg")&&!m.querySelector(".mark img"))'));
  assert(await evaluate('["robot-agent","robot-board","robot-reasoning","robot-labs"].every(c=>document.querySelector("#agent-feed .mark."+c))'));
  assert(await evaluate('[...document.querySelectorAll("#agent-feed .replay-msg")].filter(m=>/^(OpenAI|Hugging Face)$/.test(m.querySelector("strong").textContent)).every(m=>!m.querySelector(".robot"))'));
  assert.equal(await evaluate('[...new Set([...document.querySelectorAll("#agent-feed .replay-pill")].map(p=>p.textContent))].sort().join()'),'Dramatised,Not shown here,Quoted,Reported');
  assert(await evaluate('[...document.querySelectorAll("#agent-feed .rp-quoted p")].every(p=>p.textContent.startsWith("“")&&p.textContent.endsWith("”"))'));
  assert(await evaluate('document.querySelector("#agent-feed").textContent.includes("left notes for one another")'));
  assert(await evaluate('[...document.querySelectorAll("#agent-feed a")].every(a=>a.target==="_blank"&&a.rel.includes("noopener")&&a.rel.includes("noreferrer"))'));
  assert(await evaluate('document.querySelector("[data-replay=\'all\']").disabled'));
  await noOverflow('incident agent replay desktop');
  await delay(800);await screenshot('incident-agent-replay-desktop');
  await click('[data-replay="restart"]');
  assert.equal(await evaluate('document.querySelectorAll("#agent-feed .replay-msg").length'),0);
  assert.equal(await evaluate('document.activeElement.dataset.replay'),'toggle','Disabled Restart returns focus to Play');
  await cdp('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'}]});
  for(const [mode,lines] of [['medicare',15],['mcp-poisoning',13],['echoleak',10],['hf-breakout',31]]){
    await click(`[data-incident-mode="${mode}"]`);await click('[data-incident-view="agent"]');
    await delay(1200);
    assert.equal(await evaluate('document.querySelectorAll("#agent-feed .replay-msg").length'),0,'Reduced motion must wait for Play when entering the replay');
    assert.equal(await evaluate('document.querySelector("[data-replay=\'toggle\']").textContent'),'Play');
    assert.equal(await evaluate('document.querySelector("#replay-count").textContent'),`0 / ${lines} messages`);
    await click('[data-replay="toggle"]');
    assert.equal(await evaluate('document.querySelectorAll("#agent-feed .replay-msg").length'),lines);
    assert(await evaluate('replayTimer===null&&!replayTyping'));
    assert(await evaluate('[...document.querySelectorAll(".replay-msg,.robot .eye")].every(el=>getComputedStyle(el).animationName==="none")'));
    assert.equal(await evaluate('getComputedStyle(document.querySelector("#agent-feed")).scrollBehavior'),'auto');
    await noOverflow('reduced-motion replay '+mode);
  }
  await evaluate('document.querySelector(".agent-replay").scrollIntoView()');
  await screenshot('weekend-replay-reduced-motion-desktop',false);
  await cdp('Emulation.setEmulatedMedia',{features:[]});
  await click('[data-replay="restart"]');await click('[data-replay="toggle"]');
  await click('[data-incident-view="stages"]');
  assert(await evaluate('replayTimer===null&&!replayTyping'),'Leaving the replay cancels playback');
  assert.equal(await evaluate('document.querySelectorAll("#incident-diagram .boundary-map").length'),1);
  await click('[data-incident-view="agent"]');
  await click('[data-replay="toggle"]');
  await go('#learn');
  assert(await evaluate('replayTimer===null&&!replayTyping'),'Leaving the lesson cancels playback');
  await go('#learn/agent-incidents');
  await click('[data-incident-view="agent"]');await click('[data-replay="toggle"]');
  await click('[data-incident-mode="hf-advisories"]');
  assert(await evaluate('replayTimer===null&&!replayTyping'),'Changing case cancels playback');
  assert.equal(await evaluate('document.querySelectorAll("[data-incident-view]").length'),0);
  // Medicare and EchoLeak replays: own speakers, non-disclosure notes, no government logo.
  for(const [mode, lines, phrase] of [['medicare',15,'has not been disclosed'],['echoleak',10,'does not show how the data left'],['mcp-poisoning',13,'does not repeat injected instructions']]){
    await click(`[data-incident-mode="${mode}"]`);
    assert(await evaluate('document.querySelector("[data-incident-view=\'stages\']").getAttribute("aria-pressed")==="true"'));
    await click('[data-incident-view="agent"]');
    assert.equal(await evaluate('document.querySelectorAll("#agent-feed .replay-msg").length'),0);
    await click('[data-replay="all"]');
    assert.equal(await evaluate('document.querySelectorAll("#agent-feed .replay-msg").length'),lines);
    assert(await evaluate(`document.querySelector("#agent-feed").textContent.includes(${JSON.stringify(phrase)})`));
    assert(await evaluate('[...document.querySelectorAll("#agent-feed .rp-quoted p")].every(p=>p.textContent.startsWith("“")&&p.textContent.endsWith("”"))'));
    await delay(800);await noOverflow('incident replay '+mode);await screenshot('incident-replay-'+mode+'-desktop');
  }
  await click('[data-incident-mode="mcp-poisoning"]');await click('[data-incident-view="agent"]');await click('[data-replay="all"]');
  assert(await evaluate('document.querySelector("#agent-feed").textContent.includes("Agent with a GitHub connection")'));
  assert(await evaluate('[...document.querySelectorAll("#agent-feed .replay-msg.from-agent .mark")].every(m=>m.classList.contains("robot-agent"))'));
  assert(await evaluate('[...document.querySelectorAll("#agent-feed .replay-msg")].filter(m=>m.querySelector("strong").textContent==="Invariant Labs").every(m=>!m.querySelector("img")&&!m.querySelector(".robot"))'));
  await click('[data-incident-mode="echoleak"]');await click('[data-incident-view="agent"]');await click('[data-replay="all"]');
  assert(await evaluate('document.querySelector("#agent-feed").textContent.includes("Copilot, steered")'));
  assert(await evaluate('[...document.querySelectorAll("#agent-feed .replay-msg.from-agent .mark")].every(m=>m.classList.contains("robot-steered"))'));
  await click('[data-incident-mode="medicare"]');await click('[data-incident-view="agent"]');await click('[data-replay="all"]');
  assert(await evaluate('[...document.querySelectorAll("#agent-feed .replay-msg")].filter(m=>/Prime Minister|Australian Government|Services Australia/.test(m.querySelector("strong").textContent)).every(m=>!m.querySelector("img")&&!m.querySelector(".robot"))'));
  assert(await evaluate('document.querySelector("#agent-feed").textContent.includes("Prime Minister Anthony Albanese")'));
  assert(await evaluate('document.querySelector("#agent-feed").textContent.includes("“We also should have handled our response better.”")'));
  await click('[data-incident-mode="hf-breakout"]');
  assert(await evaluate('document.querySelector("[data-incident-view=\'stages\']").getAttribute("aria-pressed")==="true"'));
  await click('[data-incident-mode="mcp-poisoning"]');
  await click('[data-incident-goto="3"]');
  assert(await evaluate('document.querySelector("#incident-diagram").textContent.includes("create_pull_request")'));
  assert(await evaluate('document.querySelector("#incident-diagram .incident-orgs img[src=\'/logos/github.svg\']")!==null'));
  await click('[data-incident-mode="echoleak"]');
  await click('[data-incident-goto="4"]');
  assert(await evaluate('document.querySelector("#incident-diagram").textContent.includes("ADDRESSED_JUNE_2025")'));
  assert(await evaluate('document.querySelector("#incident-diagram .telemetry-bar").textContent.includes("NOT A REAL LOG")'));
  await click('[data-incident-mode="hf-advisories"]');
  await click('[data-incident-goto="3"]');
  assert(await evaluate('document.querySelector("#incident-diagram").textContent.includes("CVE-2025-5120")'));
  await click('[data-incident-mode="medicare"]');
  assert.equal(await evaluate('document.querySelectorAll("#incident-diagram .timeline-map").length'),1);
  assert(await evaluate('document.querySelector("#incident-diagram .incident-orgs").textContent.includes("Services Australia")'));
  assert.equal(await evaluate('document.querySelectorAll("#incident-diagram .incident-orgs img").length'),1);
  assert.equal(await evaluate('document.querySelectorAll("#incident-diagram .timeline-events li").length'),5);
  assert.equal(await evaluate('document.querySelectorAll("#incident-diagram .step-pill").length'),5);
  assert.equal(await evaluate('document.querySelectorAll("#incident-diagram .incident-sources a").length'),7);
  assert(await evaluate('[...document.querySelectorAll("#incident-diagram a[href^=\'https://\']")].every(a=>a.target==="_blank"&&a.rel.includes("noopener")&&a.rel.includes("noreferrer"))'));
  await click('[data-incident-goto="1"]');
  assert(await evaluate('document.querySelector("#incident-diagram .evidence-pill").textContent.includes("not disclosed")'));
  await click('[data-incident-goto="3"]');
  assert(await evaluate('document.querySelector("#incident-diagram .timeline-readout").textContent.includes("84 days")'));
  assert.equal(await evaluate('document.querySelectorAll("#incident-diagram .timeline-events li.is-current").length'),3);
  await click('[data-incident-answer="0"]');
  assert(await evaluate('document.querySelector("#incident-diagram .incident-check .quiz-feedback").textContent.startsWith("Not the best fit.")'));
  await click('[data-incident-answer="1"]');
  assert(await evaluate('document.querySelector("#incident-diagram .incident-check .quiz-feedback").textContent.startsWith("Best fit.")'));
  assert(!(await evaluate('document.querySelector("#incident-diagram .incident-check .quiz-feedback").textContent.includes("Best fit. Best fit.")')), 'Incident check verdict is repeated');
  assert(await evaluate('document.querySelector("[data-incident-answer=\'1\']").getAttribute("aria-pressed")==="true"'));
  await click('[data-incident-play]');
  assert(await evaluate('document.querySelector("[data-incident-play]").textContent.includes("Pause")'));
  await click('[data-incident-play]');
  await noOverflow('incident medicare desktop');
  await screenshot('incident-medicare-desktop');
  await click('[data-incident-mode="hf-breakout"]');
  assert.equal(await evaluate('document.querySelector("#incident-diagram .incident-check .quiz-feedback").textContent'),'');
  // Curated teaching text must still be escaped, including the new renderers.
  assert(await evaluate(`(()=>{
    const unsafe='<img src=x onerror=alert(1)>';
    const example=Object.fromEntries(['title','context','before','after','question','explanation'].map(k=>[k,unsafe]));
    const exercise={title:unsafe,intro:unsafe,facts:unsafe,prompt:unsafe,steps:[unsafe],checks:[unsafe],sample:unsafe,explanation:unsafe,reflection:unsafe};
    const node=document.createElement('div');node.innerHTML=workedExample(example)+practiceExercise({id:'prompting',exercise});
    return !node.querySelector('img')&&node.textContent.includes(unsafe);
  })()`));
  await go('#first-session/build');
  await click('a[href="#lab/first-steps"]');await click('[data-create]');
  assert(await evaluate('!!document.querySelector("#policy-form")'));
  await click('[data-close]');
  await click('#finish-session-link');await waitFor('!!document.querySelector("[data-session-review]")');
  assert.equal(await evaluate('data.acknowledged'),false);
  assert.equal(await evaluate('document.querySelector("#finish-session-link").getAttribute("aria-current")'),'page');
  await evaluate('document.querySelector("[data-session-review]").focus()');
  await cdp('Input.dispatchKeyEvent',{type:'keyDown',key:' ',code:'Space',windowsVirtualKeyCode:32});
  await cdp('Input.dispatchKeyEvent',{type:'keyUp',key:' ',code:'Space',windowsVirtualKeyCode:32});
  assert.equal(await evaluate('document.querySelector("[data-session-review]").checked'),true);
  await go('#home');await go('#finish-session');
  assert.equal(await evaluate('document.querySelector("[data-session-review]").checked'),true);
  assert.equal(await evaluate('localStorage.length+sessionStorage.length'),0);
  assert(requests.slice(sessionRequestStart).every(r=>r.method==='GET'&&new URL(r.url).origin===url),'Reading guides and ticks must not mutate state or contact providers');
  await click('[data-session-forget]');
  await waitFor('document.querySelector("#session-key-result").textContent.includes("Labs has forgotten")');
  assert.equal(await evaluate('data.acknowledged'),false);
  assert.equal(await evaluate('document.querySelector("[data-session-review=keys]").checked'),false);
  await cdp('Page.reload');await waitFor('!!document.querySelector("[data-session-review]")');
  if(await evaluate('document.querySelector("#modal").open'))await click('[data-close]');
  assert.equal(await evaluate('document.querySelectorAll("[data-session-review]:checked").length'),0);
  await go('#search/handover');
  assert(await evaluate('!!document.querySelector("main a[href=\\\"#finish-session\\\"]")'));
  await go('#home');
  const helpRequestStart=requests.length;
  await click('#omarchy-help-link');await waitFor('!!document.querySelector(".desktop-help")');
  assert.equal(await evaluate('data.acknowledged'),false);
  assert.equal(await evaluate('document.querySelector("#modal").open'),false);
  assert.equal(await evaluate('document.querySelector("#omarchy-help-link").getAttribute("aria-current")'),'page');
  assert.equal(await evaluate('document.querySelectorAll(".shortcut-card").length'),5);
  assert.equal(await evaluate('document.querySelectorAll("[data-shortcut]").length'),15);
  assert.deepEqual(await evaluate('[...document.querySelectorAll(".window-controls [data-shortcut]")].map(el=>el.dataset.shortcut)'),['fullscreen','close']);
  assert.equal(await evaluate('document.querySelector("[data-shortcut=fullscreen] .shortcut-keys").textContent'),'Super + F');
  assert.equal(await evaluate('document.querySelector("[data-shortcut=close] .shortcut-keys").textContent'),'Super + W');
  assert(await evaluate('document.querySelector("[data-shortcut=close]").textContent.includes("Save first")'));
  assert.equal(await evaluate('document.querySelectorAll("main button").length'),0);
  assert(await evaluate('document.querySelector("[data-shortcut=menu]").textContent.includes("Omarchy menu")'));
  assert(await evaluate('document.querySelector(".content-review").textContent.includes("4.0.4-1")'));
  assert(await evaluate('[...document.querySelectorAll(".desktop-help .sources a")].every(a=>a.href.startsWith("https://omarchy.org/manual/")&&a.target==="_blank"&&a.rel==="noopener noreferrer")'));
  await click('.desktop-help details summary');
  assert(await evaluate('document.querySelector(".desktop-help details").open'));
  await noOverflow('Omarchy help desktop');await screenshot('omarchy-help-desktop');
  assert(requests.slice(helpRequestStart).every(r=>r.method==='GET'&&new URL(r.url).origin===url),'Help must stay read-only and local');
  await click('a[href="#learn/terminal"]');await waitFor('!!document.querySelector("#terminal-form")');
  await go('#search/workspace');
  assert(await evaluate('!!document.querySelector("main a[href=\\"#omarchy-help\\"]")'));
  await go('#home');await evaluate('policyDialog()');
  await evaluate('document.querySelectorAll("#policy-form input").forEach(el=>el.checked=true);document.querySelector("#policy-form").requestSubmit()');
  await waitFor('!document.querySelector("#modal").open');
  await screenshot('launchpad-desktop');await noOverflow('desktop home');
  assert.equal(await evaluate('document.querySelectorAll(".quick-tool").length'),4);
  await checkLogos(4);
  // Exercise the fallback without making an intentional failed network request.
  await evaluate('document.querySelector(".tool-logo").dispatchEvent(new Event("error"))');
  assert.equal(await evaluate('getComputedStyle(document.querySelector(".logo-unavailable .tool-logo")).display'),'none');
  assert.notEqual(await evaluate('getComputedStyle(document.querySelector(".logo-unavailable .logo-fallback")).display'),'none');

  await go('#web-chats');
  await delay(6100); // Let the acknowledgement toast expire before visual evidence.
  assert.equal(await evaluate('document.querySelectorAll(".web-chat-card").length'),14);
  assert.equal(await evaluate('document.querySelectorAll("[data-web-chat]").length'),13);
  await checkLogos(14);
  await screenshot('web-chat-desktop');await noOverflow('web chat');
  // Exercise the gate without visiting or logging into any external provider.
  await evaluate('data.acknowledged=false');
  await click('[data-web-chat=chatgpt]');
  assert(await evaluate('!!document.querySelector("#policy-form")'));
  assert.equal(await evaluate('!!document.querySelector("#external-chat-link")'),false);
  await evaluate('document.querySelectorAll("#policy-form input").forEach(el=>el.checked=true);document.querySelector("#policy-form").requestSubmit()');
  await waitFor('!!document.querySelector("#external-chat-link")');
  assert.equal(await evaluate('document.querySelector("#external-chat-link").href'),'https://chatgpt.com/');
  assert.equal(await evaluate('document.querySelector("#external-chat-link").rel'),'noopener noreferrer');
  assert(await evaluate('document.querySelector("#modal").textContent.includes("Nothing OFFICIAL")'));
  await click('[data-close]');
  for(const id of ['chatgpt','claude-chat','gemini-chat','grok-chat','copilot-chat','perplexity','mistral-chat','qwen-chat','huggingface','deepseek','firefly','midjourney','runway','comfyui']){
    await go('#web-tool/'+id);await checkLogos(1);
    assert(await evaluate('document.querySelector("main").textContent.includes("Concerns and context")'));
    assert(await evaluate('document.querySelector("main").textContent.includes("A small learning exercise")'));
    const reviewedAt = await evaluate(`data.content_reviews.find(x=>x.id==="chat:${id}").reviewed_at`);
    assert.match(reviewedAt, /^\d{4}-\d{2}-\d{2}$/);
    assert(await evaluate(`document.querySelector(".content-review").textContent.includes(${JSON.stringify(reviewedAt)})`));
    assert(await evaluate('document.querySelectorAll(".sources a").length>0'));
    assert.equal(await evaluate('document.querySelector(".nav-link[aria-current]").hash'),'#web-chats');
    if(id==='huggingface'){
      assert.equal(await evaluate('document.querySelectorAll(".risk-checks li").length'),4);
      assert(await evaluate('document.querySelector(".risk-checks").textContent.includes("trust_remote_code=True")'));
      assert(await evaluate('document.querySelector(".risk-checks").textContent.includes("not a safety certificate")'));
      assert(await evaluate('[...document.querySelectorAll(".risk-checks a")].every(a=>new URL(a.href).hostname==="huggingface.co"&&a.rel==="noopener noreferrer")'));
      await screenshot('huggingface-risks-desktop');
    }
    if(id==='deepseek'){
      assert.equal(await evaluate('document.querySelectorAll("[data-web-chat]").length'),0);
      await evaluate('webChatDialog("deepseek")');
      assert.equal(await evaluate('document.querySelector("#modal").open'),false);
      assert(await evaluate('document.querySelector("main").textContent.includes("001-2025")'));
      await screenshot('deepseek-profile-desktop');
    }else{
      await click('[data-web-chat="'+id+'"]');
      assert.equal(await evaluate('document.querySelector("#external-chat-link").href'),await evaluate('data.web_chats.find(x=>x.id==='+JSON.stringify(id)+').url'));
      await click('[data-close]');
    }
  }
  await go('#web-tool/runway');await screenshot('creative-profile-desktop');
  await go('#keep-current');
  assert.equal(await evaluate('document.querySelectorAll(".resource-card").length'),5);
  assert.equal(await evaluate('document.querySelector(".nav-link[aria-current]").hash'),'#keep-current');
  assert(await evaluate('[...document.querySelectorAll(".resource-card")].find(el=>el.querySelector("h2").textContent==="Stanford HELM").textContent.includes("Review pending")'));
  await screenshot('keep-current-desktop');await noOverflow('keep current');
  await evaluate('data.acknowledged=false');
  await click('[data-resource=artificial-analysis]');
  assert(await evaluate('!!document.querySelector("#policy-form")'));
  await evaluate('document.querySelectorAll("#policy-form input").forEach(el=>el.checked=true);document.querySelector("#policy-form").requestSubmit()');
  await waitFor('!!document.querySelector("#external-chat-link")');
  assert.equal(await evaluate('document.querySelector("#external-chat-link").href'),'https://artificialanalysis.ai/');
  assert.equal(await evaluate('document.querySelector("#external-chat-link").rel'),'noopener noreferrer');
  await click('[data-close]');
  for(const id of ['arena','helm','swe-bench','hf-papers']){
    await click('[data-resource="'+id+'"]');
    assert.equal(await evaluate('document.querySelector("#external-chat-link").href'),await evaluate('data.resources.find(x=>x.id==='+JSON.stringify(id)+').url'));
    await click('[data-close]');
  }
  await go('#search/Artificial%20Analysis');
  assert.equal(await evaluate('document.querySelectorAll(".resource-card").length'),1);
  await go('#search/Runway');
  assert.equal(await evaluate('document.querySelectorAll(".web-chat-card").length'),1);
  for(const [id,answer] of [['image-video',2],['reading-leaderboards',0]]){
    await go('#learn/'+id);
    assert.equal(await evaluate('document.querySelectorAll(".diagram-node").length'),3);
    if(id==='image-video') assert(await evaluate('document.querySelector(".diagram-caption").textContent.includes("does not prove")'));
    await click('[data-answer="'+answer+'"]');
    assert(await evaluate('document.querySelector("#quiz-feedback").textContent.startsWith("Best fit.")'));
    await screenshot(id+'-desktop');
  }
  await go('#search/Perplexity');assert.equal(await evaluate('document.querySelectorAll(".web-chat-card").length'),1);
  await go('#learn/open-models');
  assert(await evaluate('document.querySelector(".diagram").textContent.includes("Hosted runner")'));
  // Named-product marks: local, decorative, loaded, beside visible names.
  for(const [hash, srcs] of [['#learn/open-models','/logos/huggingface.svg,/logos/qwen.svg,/logos/ollama.svg'],['#learn/image-video','/logos/firefly.svg,/logos/midjourney.svg,/logos/runway.svg,/logos/comfyui.svg'],['#learn/models-costs','/logos/ollama.svg'],['#learn/chat-agents','/logos/claudecode.svg,/logos/codex.svg,/logos/geminicli.svg,/logos/opencode.svg'],['#learn/tools-skills','/logos/modelcontextprotocol.svg'],['#learn/identity','/logos/claudecode.svg,/logos/codex.svg,/logos/opencode.svg'],['#learn/web-chat','/logos/openai.svg,/logos/claude.svg']]){
    await go(hash);
    await evaluate('Promise.all([...document.querySelectorAll(".lesson-products img")].map(img=>img.decode().catch(()=>null)))');
    assert.equal(await evaluate('[...document.querySelectorAll(".lesson-products img")].map(i=>i.getAttribute("src")).join()'),srcs);
    assert(await evaluate('[...document.querySelectorAll(".lesson-products img")].every(i=>i.alt===""&&i.naturalWidth>0&&i.closest(".mark").getAttribute("aria-hidden")==="true")'));
    assert(await evaluate('[...document.querySelectorAll(".lesson-products li strong")].every(s=>s.textContent.trim().length>0)'));
    if(hash==='#learn/chat-agents'||hash==='#learn/web-chat') await screenshot('lesson-products-'+hash.slice(7)+'-desktop');
  }
  await screenshot('lesson-products-models-costs-desktop');
  // OpenClaw has no bundled mark: its name shows with initials only.
  await go('#learn/identity');
  assert.equal(await evaluate('document.querySelectorAll(".lesson-products li").length'),4);
  assert(await evaluate('[...document.querySelectorAll(".lesson-products li")].some(li=>li.textContent.includes("OpenClaw")&&!li.querySelector("img"))'));
  await screenshot('lesson-products-identity-desktop');
  await go('#learn/tools-skills');await screenshot('lesson-products-tools-skills-desktop');
  await go('#learn/image-video');await screenshot('lesson-products-image-video-desktop');
  await go('#learn/agentic-commerce');
  assert.equal(await evaluate('document.querySelectorAll(".lesson-products").length'),0);
  await go('#learn/open-models');
  assert(await evaluate('document.querySelector(".content-review").textContent.includes("2026-11-24")'));
  await click('[data-answer="2"]');
  assert(await evaluate('document.querySelector("#quiz-feedback").textContent.startsWith("Best fit.")'));
  await screenshot('open-models-desktop');

  await go('#tools');await checkLogos(17);await screenshot('tool-logos-desktop');
  await click('[data-filter="Desktop tools"]');
  assert.equal(await evaluate('document.querySelectorAll(".tool-card").length'),8);
  await checkLogos(8);await screenshot('desktop-tool-logos');
  await click('[data-tool="terminal"]');
  assert(await evaluate('document.querySelector("#modal").open'));
  // Do not submit the launch form: no external app/account interaction in smoke tests.
  await click('[data-close]');

  await go('#learn/chat-agents');
  // You're the guardrail: six fictional requests, feedback, score, recap, replay.
  assert(await evaluate('document.querySelector("#guardrail-game .guard-request").textContent.includes("BRIEF.md")'));
  assert.equal(await evaluate('document.querySelectorAll("#guardrail-game [data-guard-next]").length'),0);
  await click('[data-guard="allow"]');
  assert(await evaluate('document.querySelector(".guard-feedback").textContent.startsWith("Good call.")'));
  {const announced=async()=>{await delay(200);return evaluate('document.querySelector("#announcer").textContent');};const said=await announced();assert(said.startsWith('Good call.')&&said.endsWith('Score 1 of 1.'),said);}
  assert.equal(await evaluate('document.querySelector("#guard-score").textContent'),'Score 1 / 1');
  assert(await evaluate('[...document.querySelectorAll("[data-guard]")].every(b=>b.disabled)'));
  assert(await evaluate('document.activeElement.matches("[data-guard-next]")'));
  await click('[data-guard-next]');
  assert(await evaluate('document.activeElement.matches("[data-guard=\'allow\']")'));
  {const announced=async()=>{await delay(200);return evaluate('document.querySelector("#announcer").textContent');};const said=await announced();assert(said.startsWith('Request 2 of 6: '),said);}
  await click('[data-guard="block"]');
  assert(await evaluate('document.querySelector(".guard-feedback").textContent.startsWith("Allow fits better.")'));
  assert(await evaluate('document.querySelector("[data-guard=\'block\']").classList.contains("incorrect")&&document.querySelector("[data-guard=\'allow\']").classList.contains("correct")'));
  for(const choice of ['ask','ask','block','block']){await click('[data-guard-next]');await click(`[data-guard="${choice}"]`);}
  assert.equal(await evaluate('document.querySelector("#guard-score").textContent'),'Score 5 / 6');
  await screenshot('guardrail-game-desktop');
  await click('[data-guard-next]');
  assert(await evaluate('document.querySelector("#guard-recap").textContent==="You matched 5 of 6"&&document.activeElement.id==="guard-recap"'));
  assert.equal(await evaluate('document.querySelectorAll(".guard-recap li").length'),6);
  assert.equal(await evaluate('document.querySelectorAll(".guard-recap li.guard-wrong").length'),1);
  await noOverflow('guardrail recap desktop');
  await screenshot('guardrail-recap-desktop');
  await click('[data-guard-restart]');
  {const announced=async()=>{await delay(200);return evaluate('document.querySelector("#announcer").textContent');};const said=await announced();assert(said.startsWith('Restarted. Request 1 of 6: '),said);}
  assert(await evaluate('document.querySelector("#guardrail-game .tiny-label").textContent==="REQUEST 1 OF 6"'));
  await click('[data-mode="chat"]');
  assert(await evaluate('document.querySelector("#agent-diagram").textContent.includes("Ask a question")'));
  await click('[data-mode="agent"]');
  assert(await evaluate('document.querySelector("#agent-diagram .agent-cycle").textContent.includes("Check")'));
  assert(await evaluate('document.querySelector("#agent-diagram .cycle-c2g").textContent.includes("↑")'));
  await click('[data-trace="1"]');
  assert(await evaluate('document.querySelector("#trace-title").textContent.includes("requests a tool")'));
  assert(await evaluate('document.querySelector("#trace-checkpoint").textContent.includes("Before execution")'));
  {const announced=async()=>{await delay(200);return evaluate('document.querySelector("#announcer").textContent');};const said=await announced();assert(said.startsWith('Step 2 of ')&&said.includes('requests a tool'),said);}
  assert(await evaluate('document.querySelector("#announcer").textContent.includes(document.querySelector("#trace-checkpoint").textContent)'));
  await cdp('Input.dispatchKeyEvent',{type:'keyDown',key:'Enter',code:'Enter',text:'\r',windowsVirtualKeyCode:13});
  await cdp('Input.dispatchKeyEvent',{type:'keyUp',key:'Enter',code:'Enter',windowsVirtualKeyCode:13});
  await waitFor('document.querySelector(".agent-cycle").dataset.cycle==="result"');
  assert(await evaluate('document.querySelector("#trace-checkpoint").textContent.includes("does not show that the page filters correctly")'));
  assert(await evaluate('document.activeElement.matches("[data-trace=\'1\']")'));
  assert.equal(await evaluate('document.querySelectorAll("#agent-diagram [aria-live], #guardrail-game [aria-live], #guardrail-game [role=status]").length'),0);
  await click('[data-answer="1"]');
  assert(await evaluate('document.querySelector("#quiz-feedback").textContent.startsWith("Best fit.")'));
  await click('[data-complete]');
  await waitFor('document.querySelector("[data-complete]").textContent.includes("undo")');
  await screenshot('concept-guide-desktop');

  await go('#learn/terminal');
  const terminalRequestStart=requests.length;
  assert.equal(await evaluate('document.querySelectorAll(".command-step").length'),7);
  await evaluate('document.querySelector(".command-guide-title").scrollIntoView()');
  await screenshot('terminal-commands-desktop',false);
  const initialTerminal=await evaluate('document.querySelector("#terminal-output").textContent');
  await click('[data-fill-command=pwd]');
  assert.equal(await evaluate('document.activeElement.id'),'terminal-command');
  assert.equal(await evaluate('document.querySelector("#terminal-command").value'),'pwd');
  assert.equal(await evaluate('document.querySelector("#terminal-output").textContent'),initialTerminal);
  await cdp('Input.dispatchKeyEvent',{type:'keyDown',key:'Enter',code:'Enter',text:'\r',windowsVirtualKeyCode:13});
  await cdp('Input.dispatchKeyEvent',{type:'keyUp',key:'Enter',code:'Enter',windowsVirtualKeyCode:13});
  await waitFor('simHistory.length===1');
  const commandSteps=await evaluate('findLesson("terminal").command_practice.steps');
  for(const [index,step] of commandSteps.entries()){
    if(index)await evaluate(`document.querySelector('#terminal-command').value=${JSON.stringify(step.command)};document.querySelector('#terminal-form').requestSubmit()`);
    assert.equal(await evaluate('simHistory.at(-1)'),('$ '+step.command+'\n'+step.output).trimEnd());
    if(step.command.startsWith('cd '))assert(await evaluate('document.querySelector("#terminal-explanation").textContent.includes("no text output")'));
  }
  await click('[data-command="cd .."]');
  assert(await evaluate('simHistory.at(-1).includes("Simulation boundary")'));
  for(const [command,expected] of [['$ pwd','without the $ prompt'],['cat brief.md','File or folder not found'],['<img src=x onerror=alert(1)>','Nothing was executed']]){
    await evaluate(`document.querySelector('#terminal-command').value=${JSON.stringify(command)};document.querySelector('#terminal-form').requestSubmit()`);
    assert(await evaluate(`simHistory.at(-1).includes(${JSON.stringify(expected)})`));
  }
  assert.equal(await evaluate('!!document.querySelector("#terminal-output img")'),false);
  assert(await evaluate(`(()=>{const step=findLesson('terminal').command_practice.steps[0], original=step.command;try{step.command='<img src=x onerror=alert(1)>';const node=document.createElement('div');node.innerHTML=terminalCommandGuide(true);return !node.querySelector('img')&&node.textContent.includes(step.command);}finally{step.command=original;}})()`));
  assert.equal(requests.length,terminalRequestStart,'Terminal teaching and simulation make no requests');
  await click('[data-command="pwd"]');
  assert(await evaluate('document.querySelector("#terminal-output").textContent.includes("/practice/my-project")'));
  await click('[data-command="cd examples"]');await click('[data-command="pwd"]');
  await click('[data-command="clear"]');
  assert.equal(await evaluate('simFolder'),'examples');
  assert.equal(await evaluate('document.querySelector("#terminal-output").textContent'),'');
  await click('[data-command="pwd"]');
  assert(await evaluate('document.querySelector("#terminal-output").textContent.includes("/practice/my-project/examples")'));
  await click('[data-command="cat BRIEF.md"]');
  assert(await evaluate('document.querySelector("#terminal-output").textContent.trim().endsWith("File or folder not found in the current simulated folder. Use pwd and ls to check the location.")'));
  await click('[data-command="cd .."]');await click('[data-command="pwd"]');
  assert(await evaluate('document.querySelector("#terminal-output").textContent.trim().endsWith("/practice/my-project")'));
  await click('[data-command="cat BRIEF.md"]');
  assert(await evaluate('document.querySelector("#terminal-output").textContent.includes("Build a welcome page for a fictional community learning day.")'));
  await evaluate('document.querySelector("#terminal-command").value="touch forbidden";document.querySelector("#terminal-form").requestSubmit()');
  assert(await evaluate('document.querySelector("#terminal-output").textContent.includes("Nothing was executed")'));

  const labIDs=['first-steps','consultation','data-story','evidence','blank'];
  const projectIDs=[];
  for(const id of labIDs){
    await go('#lab/'+id);await click('[data-create]');
    await evaluate(`document.querySelector('#project-name').value=${JSON.stringify('Smoke '+id+' <safe>')};document.querySelector('#create-form').requestSubmit()`);
    await waitFor('location.hash.startsWith("#project/") && !!document.querySelector("[data-project-launch]")');
    projectIDs.push(await evaluate('location.hash.split("/")[1]'));
    assert.equal(await evaluate('document.querySelector("h1").textContent'),'Smoke '+id+' <safe>');
    assert.equal(await evaluate('document.querySelectorAll("[data-check]").length'),3);
    if(id==='evidence'){
      assert.equal(await evaluate('document.querySelector("main").innerText.includes("$2 million")'),false);
      assert.equal(await evaluate('document.querySelector("main").innerText.includes("60%")'),false);
      await click('details summary');
      assert(await evaluate('document.querySelector("main").innerText.includes("60%")'));
    }
    await click('[data-check="0"]');
    await waitFor('document.querySelector("#check-status").textContent.includes("saved")');
    assert.equal(await evaluate('!!document.querySelector("[data-direct=preview]")'),['first-steps','consultation','data-story'].includes(id));
  }
  await go('#project/'+projectIDs[0]);
  await evaluate('window.originalLaunchApi=api;window.launchPayload=null;api=async (path,payload)=>{if(path==="launch"){window.launchPayload=payload;return {message:"Test launch"};}return window.originalLaunchApi(path,payload)};data.acknowledged=false');
  await click('[data-direct=files]');
  assert.equal(await evaluate('window.launchPayload'),null);
  assert(await evaluate('!!document.querySelector("#policy-form")'));
  await click('[data-close]');await evaluate('data.acknowledged=true');
  await click('[data-direct=files]');
  assert.deepEqual(await evaluate('window.launchPayload'),{tool:'files',project:projectIDs[0]});
  await evaluate('api=window.originalLaunchApi');
  await go('#home');
  assert(await evaluate('document.querySelector(".recent-project").textContent.includes("MOST RECENTLY CREATED PROJECT")'));
  assert(await evaluate('document.querySelector(".recent-project a").getAttribute("href")==="#project/"+data.projects[0].id'));
  await go('#project/'+projectIDs[0]);
  await evaluate(`window.originalApi=api;window.releaseCheck=null;api=async (...args)=>{const result=await window.originalApi(...args);if(args[0]==='checks')await new Promise(resolve=>window.releaseCheck=resolve);return result;}`);
  await click('[data-check="1"]');
  await waitFor('typeof window.releaseCheck==="function"');
  await go('#project/'+projectIDs[1]);
  await go('#project/'+projectIDs[0]);
  assert(await evaluate(`document.querySelector('[data-check="1"]').checked`));
  assert(await evaluate('[...document.querySelectorAll("[data-check]")].every(input=>input.disabled)'));
  await go('#project/'+projectIDs[1]);
  const otherProjectStatus=await evaluate('document.querySelector("#check-status").textContent');
  await evaluate('window.releaseCheck();api=window.originalApi');
  await waitFor(`findProject(${JSON.stringify(projectIDs[0])}).checks.includes(1)`);
  assert.equal(await evaluate('document.querySelector("#check-status").textContent'),otherProjectStatus,'A pending save must not change another project status');
  await go('#project/'+projectIDs[1]);await screenshot('project-desktop');
  await cdp('Page.reload');await waitFor('!!document.querySelector("[data-check]")');
  assert(await evaluate('document.querySelectorAll("[data-check]")[0].checked'));
  await go('#learn/chat-agents');assert(await evaluate('document.querySelector("[data-complete]").textContent.includes("undo")'));
  await go('#search/terminal');assert(await evaluate('document.querySelector("main").textContent.includes("Using the terminal")'));
  await go('#projects');assert.equal(await evaluate('document.querySelectorAll(".project-row").length'),5);

  await go('#configuration');
  assert.equal(await evaluate('document.querySelectorAll(".key-form").length'),3);
  assert.equal(await evaluate('document.querySelectorAll(".model-form").length'),4);
  await screenshot('configuration-intro-desktop',false);
  const setupRequestStart=requests.length;
  for(const [provider,destination] of [['openai','https://platform.openai.com/api-keys'],['anthropic','https://platform.claude.com/settings/keys'],['google','https://aistudio.google.com/api-keys']]){
    await click('[data-setup-provider='+provider+'] summary');
    await click('[data-key-console='+provider+']');
    assert.equal(await evaluate('document.querySelector("#external-chat-link").href'),destination);
    assert.equal(await evaluate('document.querySelector("#external-chat-link").referrerPolicy'),'no-referrer');
    assert(await evaluate('document.querySelector("#external-chat-link").rel.includes("noopener")'));
    assert(await evaluate('document.querySelector("#modal").textContent.includes("Nothing OFFICIAL")'));
    await click('[data-close]');
  }
  await click('[data-settings-section=key-settings]');
  await screenshot('configuration-provider-desktop',false);
  await evaluate('document.querySelector("[data-key-console=openai]").setAttribute("data-key-console","unrecognised")');
  await click('[data-key-console=unrecognised]');
  assert.equal(await evaluate('document.querySelector("#modal").open'),false);
  assert.equal(requests.length,setupRequestStart,'Setup disclosures/confirmation send no provider requests');
  assert(await evaluate(`(()=>{
    const original=data.setup_guidance.intro;
    try{data.setup_guidance.intro='<img src=x onerror=alert(1)>';const node=document.createElement('div');node.innerHTML=setupGuidePanel();return !node.querySelector('img')&&node.textContent.includes(data.setup_guidance.intro);}
    finally{data.setup_guidance.intro=original;}
  })()`));
  assert(await evaluate('document.body.textContent.includes("Grok’s native sign-in")'));
  await evaluate('document.querySelector("[data-model-tool=grok] input").value="test-model-id";document.querySelector("[data-model-tool=grok]").requestSubmit()');
  await waitFor('document.querySelector("#toast").textContent.includes("Model preference saved")');
  await cdp('Page.reload');await waitFor('!!document.querySelector(".model-form")');
  assert.equal(await evaluate('document.querySelector("[data-model-tool=grok] input").value'),'test-model-id');
  await evaluate('document.querySelector("[data-model-tool=grok] input").value="";document.querySelector("[data-model-tool=grok]").requestSubmit()');
  await waitFor('document.querySelector("#toast").textContent.includes("Model preference saved")');
  // Local inspection only: no provider/registry traffic in the browser suite.
  await click('[data-inventory=local]');await waitFor('!!document.querySelector(".inventory-table")');
  assert.equal(await evaluate('document.querySelectorAll(".inventory-table tbody tr").length'),21);
  const fake='FAKE-BROWSER-TEST-KEY-DO-NOT-USE';
  await evaluate(`document.querySelector('.key-form input').value=${JSON.stringify(fake)};document.querySelector('.key-form').requestSubmit()`);
  await waitFor('!!document.querySelector("[data-forget=openai]")');
  assert.equal(await evaluate('document.querySelector(".key-form input").value'),'');
  assert.equal(await evaluate(`document.body.innerHTML.includes(${JSON.stringify(fake)})`),false);
  assert.equal(await evaluate('localStorage.length+sessionStorage.length'),0);
  assert.equal(await evaluate(`fetch('/api/bootstrap').then(r=>r.text()).then(s=>s.includes(${JSON.stringify(fake)}))`),false);
  await go('#tools');await click('[data-filter="All tools"]');await click('[data-tool="codex"]');
  assert(await evaluate('document.querySelector("#modal").textContent.includes("API charges may apply")'));
  await click('[data-close]');

  await evaluate('api("configuration/key",{provider:"anthropic",key:"FAKE-FINISH-KEY-NOT-REAL"})');
  await evaluate('api("configuration/key",{provider:"google",key:"FAKE-FINISH-KEY-NOT-REAL"})');
  const beforeFinish=await evaluate('fetch("/api/bootstrap").then(r=>r.json()).then(d=>JSON.stringify([d.projects,d.progress,d.configuration.models,d.acknowledged]))');
  await go('#finish-session');await click('[data-session-review=save]');
  await evaluate('window.originalSessionApi=api;api=async()=>{throw new Error("Simulated request failure")};');
  await click('[data-session-forget]');
  await waitFor('document.querySelector("#session-key-result").textContent.includes("could not confirm")');
  assert(await evaluate('fetch("/api/bootstrap").then(r=>r.json()).then(d=>d.configuration.providers.every(p=>p.configured))'));
  assert.equal(await evaluate('document.querySelector("[data-session-forget]").disabled'),false);
  assert.equal(await evaluate('document.querySelector("[data-session-review=save]").checked'),true);
  await evaluate('api=window.originalSessionApi;delete window.originalSessionApi;');
  const finishRequestStart=requests.length;
  await click('[data-session-forget]');
  await waitFor('document.querySelector("#session-key-result").textContent.includes("Labs has forgotten")');
  assert.equal(requests.slice(finishRequestStart).filter(r=>r.method==='POST').length,1);
  assert(requests.slice(finishRequestStart).every(r=>new URL(r.url).origin===url&&new URL(r.url).pathname==='/api/configuration/forget'));
  assert(await evaluate('fetch("/api/bootstrap").then(r=>r.json()).then(d=>d.configuration.providers.every(p=>!p.configured))'));
  assert.equal(await evaluate('document.querySelector("[data-session-review=keys]").checked'),false);
  for(const id of ['stop','keys','accounts','handover'])await click('[data-session-review="'+id+'"]');
  assert(await evaluate('document.querySelector("#finish-review-status").textContent.includes("does not verify")'));
  await delay(6100); // Let the action status toast expire before visual evidence.
  await screenshot('finish-session-desktop');await noOverflow('finish session');
  const tickRequestStart=requests.length;
  await click('[data-session-clear]');
  assert.equal(await evaluate('document.querySelectorAll("[data-session-review]:checked").length'),0);
  assert.equal(requests.length,tickRequestStart);
  assert.equal(await evaluate('fetch("/api/bootstrap").then(r=>r.json()).then(d=>JSON.stringify([d.projects,d.progress,d.configuration.models,d.acknowledged]))'),beforeFinish);
  await go('#configuration');await click('[data-forget="all"]');
  await waitFor('!document.querySelector("[data-forget=openai]")');
  await screenshot('configuration-desktop');
  await go('#programme');assert.equal(await evaluate('document.querySelectorAll(".doc-card").length'),9);
  await screenshot('programme-desktop');
  for(const id of ['programme','learner','deployment','credentials','curriculum','maintenance','open-models','content-maintenance','improvement-schedule']){await go('#docs/'+id);assert(await evaluate('document.querySelector(".document-reader").textContent.length>1000'));}
  await go('#docs/maintenance');
  assert.equal(await evaluate('document.querySelectorAll(".document-reader ol li").length'),6,'Promotion and rollback steps must be an ordered list');

  // Every answer must explain that choice, allow a retry and leave bookmarks unchanged.
  const progressBeforeQuiz=await evaluate('JSON.stringify(data.progress)');
  // Exercise every guide and both keyboard-sized and narrow viewports.
  for(const id of ['ai-basics','chat-agents','terminal','context','prompting','tools-skills','agentic-commerce','checking','memory','identity','responsible-use','models-costs','web-chat','open-models','image-video','reading-leaderboards']){
    await go('#learn/'+id);assert.equal(await evaluate('document.querySelectorAll(".quiz-option").length'),3);await noOverflow('guide '+id);
    const lesson=await evaluate('data.lessons.find(x=>x.id==='+JSON.stringify(id)+')');
    assert.equal(await evaluate('document.querySelectorAll(".quiz-option[aria-pressed=true]").length'),0);
    for(const answer of [0,1,2,lesson.correct]){
      await click('[data-answer="'+answer+'"]');
      assert.equal(await evaluate('document.querySelector("#quiz-feedback").textContent'),(answer===lesson.correct?'Best fit. ':'Not the best fit. ')+lesson.option_feedback[answer]);
      assert.equal(await evaluate('document.querySelectorAll(".quiz-option[aria-pressed=true]").length'),1);
      assert.equal(await evaluate('document.querySelectorAll(".quiz-option.correct").length'),Number(answer===lesson.correct));
      assert.equal(await evaluate('document.querySelectorAll(".quiz-option.incorrect").length'),Number(answer!==lesson.correct));
    }
  }
  assert.equal(await evaluate('JSON.stringify(data.progress)'),progressBeforeQuiz);
  assert.equal(await evaluate("fetch('/api/bootstrap').then(r=>r.json()).then(d=>JSON.stringify(d.progress))"),progressBeforeQuiz);
  await go('#learn');await screenshot('learn-index-desktop');
  await go('#learn/memory');await click('[data-answer="0"]');await screenshot('scenario-feedback-desktop');
  await cdp('Emulation.setDeviceMetricsOverride',{width:820,height:900,deviceScaleFactor:1,mobile:false});
  for(const hash of ['#home','#first-session','#glossary','#learn/ai-basics','#learn/web-chat','#learn/context','#learn/checking','#finish-session','#omarchy-help','#keep-current','#learn/image-video','#learn/reading-leaderboards','#web-tool/runway','#web-chats','#web-tool/deepseek','#web-tool/perplexity','#tools','#labs','#learn/open-models','#learn/chat-agents','#learn/agentic-commerce','#learn/agent-incidents','#configuration','#programme','#project/'+projectIDs[1]]){await go(hash);await noOverflow('tablet '+hash);}
  await cdp('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:false});
  assert.equal(await evaluate('getComputedStyle(document.querySelector("#navigation")).display'),'none');
  await evaluate('document.querySelector(".mobile-nav-toggle").focus()');
  assert.equal(await evaluate('document.activeElement.className'),'mobile-nav-toggle');
  await cdp('Input.dispatchKeyEvent',{type:'keyDown',key:'Enter',code:'Enter',text:'\r',windowsVirtualKeyCode:13});
  await cdp('Input.dispatchKeyEvent',{type:'keyUp',key:'Enter',code:'Enter',windowsVirtualKeyCode:13});
  assert.equal(await evaluate('document.querySelector(".mobile-nav-toggle").getAttribute("aria-expanded")'),'true');
  assert.notEqual(await evaluate('getComputedStyle(document.querySelector("#navigation")).display'),'none');
  await click('#navigation a[href="#home"]');
  assert.equal(await evaluate('document.querySelector(".mobile-nav-toggle").getAttribute("aria-expanded")'),'false');
  await click('.mobile-nav-toggle');
  await evaluate(`document.querySelector('#navigation a[href="#home"]').focus()`);
  await cdp('Input.dispatchKeyEvent',{type:'keyDown',key:'Enter',code:'Enter',text:'\r',windowsVirtualKeyCode:13});
  await cdp('Input.dispatchKeyEvent',{type:'keyUp',key:'Enter',code:'Enter',windowsVirtualKeyCode:13});
  assert.equal(await evaluate('document.querySelector(".mobile-nav-toggle").getAttribute("aria-expanded")'),'false');
  assert.equal(await evaluate('document.activeElement.className'),'mobile-nav-toggle');
  for(const hash of ['#home','#first-session','#glossary','#learn/ai-basics','#learn/web-chat','#learn/context','#learn/checking','#finish-session','#omarchy-help','#keep-current','#learn/image-video','#learn/reading-leaderboards','#web-tool/runway','#web-chats','#web-tool/deepseek','#web-tool/perplexity','#tools','#labs','#learn/open-models','#learn/web-chat','#learn/chat-agents','#learn/agentic-commerce','#learn/agent-incidents','#learn/terminal','#projects','#configuration','#programme','#docs/deployment','#docs/open-models','#project/'+projectIDs[1]]){await go(hash);await noOverflow('mobile '+hash);}
  await go('#omarchy-help');await screenshot('omarchy-help-mobile');
  assert(await evaluate('document.querySelector("#omarchy-help-link").getBoundingClientRect().width>0'));
  await cdp('Emulation.setDeviceMetricsOverride',{width:320,height:740,deviceScaleFactor:1,mobile:false});
  await noOverflow('Omarchy help small phone');
  await evaluate('document.querySelector("#search").focus()');
  await cdp('Input.insertText',{text:'checking'});
  await cdp('Input.dispatchKeyEvent',{type:'keyDown',key:'Tab',code:'Tab',windowsVirtualKeyCode:9});
  await cdp('Input.dispatchKeyEvent',{type:'keyUp',key:'Tab',code:'Tab',windowsVirtualKeyCode:9});
  assert(await evaluate('document.activeElement.matches("#search-form button[type=submit]")'));
  await cdp('Input.dispatchKeyEvent',{type:'keyDown',key:'Enter',code:'Enter',text:'\r',windowsVirtualKeyCode:13});
  await cdp('Input.dispatchKeyEvent',{type:'keyUp',key:'Enter',code:'Enter',windowsVirtualKeyCode:13});
  await waitFor('location.hash==="#search/checking" && !!document.querySelector(\'main a[href="#learn/checking"]\')');
  assert(await evaluate('document.activeElement===document.querySelector("main")'));
  await noOverflow('search results small phone');
  await go('#configuration');
  for(const detail of ['#facilitator-access','[data-setup-provider=openai]','[data-setup-provider=anthropic]','[data-setup-provider=google]'])await click(detail+' summary');
  await noOverflow('expanded setup guide small phone');
  await evaluate('document.querySelector("[data-settings-section=key-settings]").click()');
  await screenshot('configuration-keys-mobile',false);
  await evaluate('document.querySelector("[data-setup-provider=google]").scrollIntoView()');
  await screenshot('configuration-provider-mobile',false);
  await click('[data-key-console=google]');await noOverflow('key console confirmation small phone');await click('[data-close]');
  await go('#configuration');await evaluate('window.scrollTo(0,0)');await screenshot('configuration-mobile',false);
  await go('#first-session/chat');await noOverflow('offline chatbot route small phone');
  await screenshot('first-session-offline-chat-mobile',false);
  await go('#first-session/desktop');await noOverflow('first session small phone');
  await evaluate('document.querySelector(".starting-command-guide summary").focus()');
  await cdp('Input.dispatchKeyEvent',{type:'keyDown',key:' ',code:'Space',windowsVirtualKeyCode:32});
  await cdp('Input.dispatchKeyEvent',{type:'keyUp',key:' ',code:'Space',windowsVirtualKeyCode:32});
  assert(await evaluate('document.querySelector(".starting-command-guide").open'));
  assert.equal(await evaluate('document.querySelectorAll(".starting-command-guide .command-step").length'),7);
  assert.equal(await evaluate('document.querySelectorAll(".starting-command-guide button").length'),0);
  await noOverflow('getting started expanded commands small phone');
  await go('#learn/terminal');
  assert.equal(await evaluate('simFolder'),'');
  await click('.command-parts summary');
  await noOverflow('terminal command walkthrough small phone');
  await evaluate('document.querySelector(".command-step").scrollIntoView()');
  await screenshot('terminal-commands-mobile',false);
  await go('#finish-session');await noOverflow('finish session small phone');
  for(const hash of ['#glossary','#learn/ai-basics','#learn/web-chat','#learn/prompting','#learn/checking','#learn/context']){
    await go(hash);await noOverflow('beginner small phone '+hash);
    if(await evaluate('!!document.querySelector(".reader details")')){await click('.reader details summary');await noOverflow('expanded example '+hash);}
  }
  await cdp('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:false});
  await go('#learn/memory');await click('[data-answer="1"]');await screenshot('scenario-feedback-mobile');await noOverflow('mobile scenario feedback');
  for(const id of ['prompting','context','checking']){
    await go('#learn/'+id);await click('.practice-exercise summary');
    await noOverflow('everyday mobile '+id);await screenshot('everyday-'+id+'-mobile');
  }
  await go('#learn/web-chat');await click('.practice-exercise summary');await screenshot('chatbot-exercise-mobile');
  await go('#glossary');await screenshot('glossary-mobile');
  await go('#learn');await screenshot('learn-index-mobile');
  await go('#first-session');await screenshot('first-session-mobile');
  await go('#finish-session');await screenshot('finish-session-mobile');
  await go('#feedback');await click('[data-feedback-review]');await noOverflow('feedback mobile');await screenshot('feedback-mobile');
  await evaluate('document.querySelector("#feedback-message").focus()');
  assert.equal(await evaluate('document.activeElement.id'),'feedback-message');
  await cdp('Input.dispatchKeyEvent',{type:'keyDown',key:'Tab',code:'Tab',windowsVirtualKeyCode:9});
  await cdp('Input.dispatchKeyEvent',{type:'keyUp',key:'Tab',code:'Tab',windowsVirtualKeyCode:9});
  assert.equal(await evaluate('document.activeElement.id'),'feedback-confirmed');
  await go('#finish-session');
  assert(await evaluate('document.querySelector("#finish-session-link").getBoundingClientRect().width>0'));
  await go('#keep-current');await screenshot('keep-current-mobile');
  await go('#learn/image-video');await screenshot('image-video-mobile');
  await go('#web-tool/perplexity');await screenshot('tool-profile-mobile');
  await go('#web-tool/huggingface');await noOverflow('mobile Hugging Face risks');await screenshot('huggingface-risks-mobile');
  await go('#learn/agent-incidents');await noOverflow('incident breakout mobile');await screenshot('incident-breakout-mobile');
  await click('[data-incident-mode="medicare"]');await click('[data-incident-goto="3"]');await noOverflow('incident medicare mobile');await screenshot('incident-medicare-mobile');await click('[data-incident-mode="hf-breakout"]');
  await go('#tools');await click('[data-filter="Desktop tools"]');await checkLogos(8);await noOverflow('mobile desktop logos');
  await go('#home');await screenshot('launchpad-mobile');
  const contextQuestionRequests=requests.length;
  for(const width of [320,390,1440]){
    await cdp('Emulation.setDeviceMetricsOverride',{width,height:1080,deviceScaleFactor:1,mobile:false});
    await go('#learn/context');
    for(const answer of [0,2,1]){
      await click('[data-answer="'+answer+'"]');
      await noOverflow('context question feedback '+answer+' at '+width);
      await evaluate('document.querySelector(".quiz").scrollIntoView()');
      await screenshot('weekend-context-question-'+answer+'-'+width,false);
    }
  }
  assert.equal(requests.length,contextQuestionRequests,'Context question and retries make no requests');
  // Evidence labels and product captions must remain readable beside the dark replay.
  for(const width of [320,390,1440]){
    await cdp('Emulation.setDeviceMetricsOverride',{width,height:1080,deviceScaleFactor:1,mobile:false});
    await go('#learn/chat-agents');await noOverflow('lesson product marks '+width);
    await checkEvidenceContrast();
    await evaluate('document.querySelector(".lesson-products").scrollIntoView()');
    await screenshot('weekend-product-marks-'+width,false);
    const checkpointRequests=requests.length;
    for(const motion of ['no-preference','reduce']){
      await cdp('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:motion}]});
      await click('[data-mode="agent"]');
      for(let step=0;step<5;step++){
        await click(`[data-trace-goto="${step}"]`);
        await noOverflow('agent checkpoint '+step+' '+motion+' '+width);
        assert(await evaluate('document.querySelector("#trace-checkpoint").getBoundingClientRect().width>0'));
        if(motion==='reduce')assert(await evaluate('[...document.querySelectorAll("#agent-diagram .diagram-node,#agent-diagram .diagram-arrow")].every(el=>getComputedStyle(el).animationName==="none")'));
        if(motion==='reduce'&&(step===1||step===4)){
          await evaluate('document.querySelector("#trace-checkpoint").scrollIntoView({block:"center"})');
          await screenshot('weekend-agent-checkpoint-'+step+'-'+width,false);
        }
      }
      await click('[data-trace="1"]');
      assert.equal(await evaluate('document.querySelector(".agent-cycle").dataset.cycle'),'goal');
      await click('[data-trace="1"]');await click('[data-trace="-1"]');
      assert.equal(await evaluate('document.querySelector(".agent-cycle").dataset.cycle'),'goal');
    }
    await cdp('Emulation.setEmulatedMedia',{features:[]});
    assert(await evaluate('document.querySelector(".guard-intro").textContent.includes("before execution")'));
    await evaluate('document.querySelector("#guardrail-game").scrollIntoView({block:"start"})');
    await noOverflow('guardrail checkpoint '+width);await screenshot('weekend-guardrail-checkpoint-'+width,false);
    assert.equal(requests.length,checkpointRequests,'Loop and guardrail inspection makes no requests');
    await go('#learn/agent-incidents');
    for(const mode of ['hf-breakout','medicare','mcp-poisoning','echoleak']){
      await click(`[data-incident-mode="${mode}"]`);await click('[data-incident-view="agent"]');await click('[data-replay="all"]');
      await delay(400);await noOverflow('replay '+mode+' '+width);
      await checkEvidenceContrast();
      assert(await evaluate('document.querySelector("#agent-feed").scrollWidth<=document.querySelector("#agent-feed").clientWidth+1'),'Replay feed must not scroll horizontally');
      await evaluate('document.querySelector(".agent-replay").scrollIntoView()');
      await screenshot('weekend-replay-'+mode+'-'+width,false);
    }
  }
  assert.deepEqual(errors,[],'Browser errors');
  assert.equal(serverErrors,'','Server errors');
  console.log('PASS: offline Omarchy help before acknowledgement, shortcut guidance/search/recovery, bundled tool/chat logos and fallback, launchpad, web-chat confirmation/gate/search, open-model diagrams/reviews/quiz, credentials without leaks, models/persistence, inventory, optional first-session route, manual finish checklist/key removal/failure/reload checks, nine documents, fifteen lessons, three beginner routes, glossary navigation/search, offline chatbot exercise and worked examples, five current-awareness resources, five projects and responsive layouts.');
  console.log('Screenshots: '+reports);
}finally{
  if(socket)socket.close();
  if(browser){browser.kill('SIGTERM');await new Promise(resolve=>{if(browser.exitCode!==null)resolve();else browser.once('exit',resolve);});}
  if(server){server.kill('SIGTERM');await new Promise(resolve=>{if(server.exitCode!==null)resolve();else server.once('exit',resolve);});}
  await rm(temporary,{recursive:true,force:true});
}
