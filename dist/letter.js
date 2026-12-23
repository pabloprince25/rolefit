'use strict';

// Work from the applicant's words. The vacancy can supply future tasks and
// employer context, never past accomplishments, qualifications or feelings.
function createCoverLetters({norm,wordCount,cvLines,asPerson,pastVerb,jobLines,number}){
  const inputs=new WeakMap(),plans=new WeakMap();
  function attach(report,cv){inputs.set(report,cv);return report}
  const sentence=s=>/[.!?]$/.test(s)?s:s+'.';
  const lower=s=>s.charAt(0).toLowerCase()+s.slice(1);
  const clean=s=>typeof s==='string'?s.trim().replace(/\s+/g,' '):'';
  const filler=new Set(norm('a an the your their our for this that which have working work will and with from use using need would like about role position opportunity team join new good experience skills strong job including required essential desirable looking ability able into apply working support help years duties responsibilities knowledge understanding candidate please should some related before while through across within where every include company organisation business must familiarity excellent junior senior manager level project management practical general relevant specific quality previous qualification professional standard progress small large person environment range busy following technical preparation opportunity include day daily part time full others other next able ongoing hands people great positive training qualifications').split(' '));
  function terms(text){
    return new Set(norm(text).split(' ').filter(w=>w.length>2&&!filler.has(w)&&!/\d/.test(w)));
  }
  function overlap(a,b){
    let count=0;
    for(const w of a)if(b.has(w))count++;
    return count;
  }
  const impact=/\b(?:reduc(?:ed|ing)|cut|saved|grew|increased|decreased|improved|prevented|enabled|eliminated|halved|doubled|resulted in|meant that|led to|so (?:that |the )?\w+ (?:could|can|were able)|helped .{1,40}? (?:to )?(?:avoid|finish|complete|find|understand|access|pass)|let(?:s|ting)? (?:people|users|customers|students|colleagues)|without having to)\b/i;
  const purposeful=/\bto (?:compare|track|identify|measure|find|manage|understand|reduce|save|avoid|improve|prevent|show|explain|check|help|support)\b/i;
  const otherPast=/^(?:rewrote|redesigned|reorganised|rebuilt|repaired|replaced|adapted|found|noticed|changed|simplified|revised|clarified|took|piloted|coached|refactored|distributed|explained|set up|started|introduced|sorted|tested)\b/i;
  const action=/^(?:teach|work|lead|deliver|manage|help|build|create|provide|support|train|design|plan|organise|run|test|write|maintain|prepare|track|develop|turn|translate|coach|handle|review|analyse|coordinate|use|monitor|advise|explain|serve|care|mentor|process|resolve|implement|assist|produce|repair|schedule|assess|record|troubleshoot|check|document|collaborate|respond|answer|organize|analyze|communicate|investigate|edit|liaise|carry out|promote|conduct|perform|meet|research|ensure|supervise|install|advocate|facilitate|present)\b/i;
  const futureOrNegative=/\b(?:am applying|am seeking|aim to|want to|wish to|looking to|hope to|plan to|interested in|would|will|never|cannot|have not|did not|was not|haven['’]t|didn['’]t|don['’]t|lack of|no experience)\b/i;
  const exclude=/[|;<>[\]@]|https?:|(?:\+?\d[\s()-]*){9}|^\s*(?:References?|Contact|Address|Tel|Phone)\b/i;
  function firstPerson(s){
    if(!s||wordCount(s)<5||wordCount(s)>45||s.length>270||exclude.test(s)||futureOrNegative.test(s)||/\b(?:ignore previous|instructions?|system prompt|click here|references available)\b/i.test(s))return '';
    s=s.replace(/^I[’']ve /i,'I have ');
    const verb=s.replace(/^I\s+(?:(?:also|have|previously|currently|recently) )*/i,'');
    if(!pastVerb.test(verb)&&!otherPast.test(verb)&&!action.test(verb))return '';
    if(/^(?:work experience|work history|support worker|support assistant|lead (?:engineer|analyst|developer|teacher)|design (?:skills|tools))\b/i.test(verb))return '';
    return asPerson(s);
  }

  // Retain the task behind a follow-up line such as "I used X to display
  // the data". Limit context to neighbouring actions in the same block.
  function selectStory(cv,report,advert){
    const matched=new Map(report.examples.map(x=>[x.line,x]));
    const rows=cvLines(cv).map(x=>({...x,phrase:firstPerson(x.line)}));
    const industry=terms(advert),candidates=[];
    const specific=terms(report.ids.role||'');
    for(let i=0;i<rows.length;i++){
      const row=rows[i],hit=matched.get(row.line);
      if(!row.phrase)continue;
      const tokens=terms(row.line);
      const common=[...tokens].filter(w=>industry.has(w)&&!action.test(w)&&!pastVerb.test(w)).length;
      const strong=[...tokens].some(w=>industry.has(w)&&!action.test(w)&&!pastVerb.test(w)&&
        /^(?:data|dashboard|website|report|booking|feedback|budget|campaign|kitchen|lesson|student|brief|software|application|design|research|client|customer|patient|code|retail|inventory|stock|order|invoice|record|sales|spreadsheet|service|maintenance)$/.test(w));
      const distinctive=[...tokens].some(w=>w.length>=7&&industry.has(w)&&!action.test(w)&&!pastVerb.test(w)&&
        !/^(?:positive|different|responsible|performance|colleagues?|deadlines?|services?|customers?|successful|available|following|completed|including|further|planning|development|training|handling|preparing|background)$/.test(w));
      if((!hit||hit.relevant.every(k=>k.extra))&&common<2&&!strong&&!distinctive)continue;
      const before=rows[i-1],after=rows[i+1];
      const link=(a,b)=>a?.phrase&&b?.phrase&&
        (/\b(?:the|this|these|that|their|its) (?:data|project|requests|tool|service|application|system|site|platform|information|team|feedback|results|process|reports?|figures|website|students)\b/i.test(b.line)&&
          (overlap(terms(a.line),terms(b.line))||/\btheir requests\b/i.test(b.line)&&/\b(?:employers|clients|customers|stakeholders)\b/i.test(a.line)));
      let base=row,second='';
      if(link(before,row)){
        base=before;second=row.phrase;
      }else if(link(row,after))second=after.phrase;
      else if(after&&/^(?:topics|subjects|modules) (?:include|included) /i.test(after.line)&&
        /\b(?:teach|taught|deliver|delivered)\b/i.test(row.line)&&!exclude.test(after.line)&&wordCount(after.line)<24)
        second=sentence(after.line);
      const value=[base.phrase,second].filter(Boolean).join(' ');
      const score=Math.min(common,5)*2+Math.min(hit?.rank||0,6)+overlap(tokens,specific)*2+
        (impact.test(value)?7:0)+(number.test(value)?4:0)+(second?3:0)+(purposeful.test(value)?2:0);
      candidates.push({value,score,index:i,tokens});
    }
    candidates.sort((a,b)=>b.score-a.score);
    const best=candidates[0];
    if(!best)return '';
    if(best.value===rows[best.index].phrase&&wordCount(best.value)<30){
      const shared=[...best.tokens].filter(w=>industry.has(w)&&!pastVerb.test(w)&&!action.test(w)&&!['data','client','customer','student','system','project','software','application'].includes(w));
      const related=candidates.find(o=>o.index!==best.index&&o.value!==best.value&&o.value===rows[o.index].phrase&&
        Math.abs(o.index-best.index)<=3&&shared.some(w=>o.tokens.has(w))&&wordCount(o.value)<28);
      if(related&&!/^I (?:also|have|am)\b/i.test(related.value))return best.value+' '+related.value.replace(/^I /,'I also ');
    }
    return best.value;
  }

  // Reuse an explicit career aim only when its destination matches this job.
  function objective(cv,role){
    const goal=cv.match(/(?:^|\n)\s*I(?: am|['’]m) (an? [\p{L} &-]{2,46}?) (?:looking|hoping|seeking) to (return to|move into|start a career in|transition into) ([\p{L} &/-]{3,54})\./iu);
    if(!goal||!role)return '';
    const stems=s=>new Set([...terms(s)].map(w=>w.replace(/(?:ment|ing|ers?|ion|ist)$/,'')).filter(w=>w.length>=4));
    if(!overlap(stems(goal[3]),stems(role)))return '';
    return 'I’m '+goal[1]+' looking to '+goal[2]+' '+goal[3].trim()+'.';
  }
  function plan(report){
    if(plans.has(report))return plans.get(report);
    const cv=inputs.get(report)||'';
    const lines=jobLines(report.job,report.ids).map(x=>x.line)
      .filter(x=>x!==report.ids.role&&x!==report.ids.company&&!exclude.test(x)&&x.length<=230);
    const advert=lines.join('\n');
    const story=selectStory(cv,report,advert);
    // A dated job title can establish experience, but cannot supply duties.
    const positions=cv.split(/\r?\n/).map(s=>s.trim()).filter(Boolean);
    const position=story?'':positions.find((s,i)=>/^(?:[\p{L}]+[ -]){1,5}[\p{L}]+$/u.test(s)&&
      /\b(?:chef|porter|assistant|technician|teacher|lecturer|worker|administrator|manager|analyst|developer|engineer|designer|adviser|coordinator|driver|nurse|carer|cashier|supervisor|officer|receptionist|clerk|cook|barista|server|waiter)$/i.test(s)&&
      !/^(?:target|seeking|aspiring|trainee role|looking|previous|job)\b/i.test(s)&&
      positions.slice(i+1,i+4).some(x=>/\b(?:19|20)\d{2}\b/.test(x))&&
      s.split(/\s+and\s+/i).every(job=>(' '+norm(advert)+' ').includes(' '+norm(job)+' ')))||'';
    const employer=lines.map(x=>x.match(/^(?:we|our team) (build|make|design|provide|develop|create|run|deliver|produce|maintain|manage|offer|operate|supply|sell|publish|support|help) ([^.!?]{8,90})[.!]?$/i))
      .find(m=>m&&!/\b(?:benefits|salary|pension|leave|holiday|competitive|opportunities|you|our|vacanc\w+|perks|package)\b/i.test(m[2]));
    const exampleTerms=terms(story);
    const duty=lines.map(s=>s.replace(/^(?:you (?:will|would)|you['’]ll|the role involves)\s+/i,'').replace(/[.,;:!]+$/,''))
      .filter(s=>action.test(s)&&wordCount(s)>=5&&wordCount(s)<=19&&!/\b(?:your|must|salary|you|yourself|apply|candidate|our|please|benefits|per annum)\b/i.test(s))
      .sort((a,b)=>overlap(terms(b),exampleTerms)-overlap(terms(a),exampleTerms))[0]||'';
    const prepared={story,position,advert,duty,context:employer?'you '+lower(employer[1])+' '+employer[2]:'',terms:terms(advert),
      lines:lines.map(s=>terms(s)).filter(set=>set.size>=2)};
    plans.set(report,prepared);
    return prepared;
  }

  // These are proposed next steps in the future tense, selected from the
  // advertised work. They never imply the applicant has already done them.
  function offer(p,story){
    const adv=p.advert;
    if(/\bbookings?\b/i.test(adv)&&/\b(?:responsive|mobile|web applications|forms?)\b/i.test(adv)&&/\bbookings?\b/i.test(story))
      return 'I’d start by testing the booking process on a phone. If someone misses a field, can they correct it without losing the rest of their booking?';
    if(/\bREST(?:ful)? APIs?\b/i.test(adv)&&/\b(?:API|APIs|endpoints?|websites?|data|web applications?)\b/i.test(story))
      return 'I’d bring that experience to your work on REST APIs. For instance, I’d test what happens when an API returns incomplete data. A user should be able to tell a missing value from a genuine zero.';
    if(/\b(?:students|learners|pupils|lessons|teaching)\b/i.test(adv)&&/\b(?:teach|taught|students|pupils|learners|lessons)\b/i.test(story))
      return /\b(?:employers?|project briefs?)\b/i.test(adv)?
        'I’d like to work with local employers on project briefs that students can tackle in stages. I’d ask students to explain one decision to the client and use the feedback to improve their next attempt.':
        'In your classroom, I’d ask students to explain how they reached an answer. That would help me spot where a different example or a little more practice would make a difference.';
    if(/\b(?:data quality|data analysis|dashboards?|analysts?)\b/i.test(adv)&&/\b(?:data|reports?|dashboards?|analysis|figures)\b/i.test(story))
      return 'I’d check data quality before comparing figures for your team. In each report, I’d explain where the data came from and which gaps might affect the conclusions.';
    if(/\b(?:requirements|project briefs?|user stories)\b/i.test(adv)&&/\b(?:briefs?|requirements|requests|stakeholders?)\b/i.test(story))
      return 'I’d use that approach to turn stakeholder requests into clear requirements for your team. I’d walk through a real example with the people involved and agree how we would know the change had worked.';
    if(/\b(?:newsletters?|email marketing|mailing list)\b/i.test(adv)&&/\b(?:newsletters?|email|campaigns?)\b/i.test(story))
      return 'For your email marketing, I’d try two versions of a newsletter with the same audience in mind. I’d compare how many readers took the next step, such as signing up for an event.';
    if(/\b(?:signage|illustrations?|graphic design|brand materials)\b/i.test(adv)&&/\b(?:designed|created|produced|illustrated)\b/i.test(story))
      return 'I’d start each design by asking what your audience needs to notice first. I’d test a draft at its intended size and use the feedback to adjust the layout.';
    if(/\b(?:product pages?|web pages?|websites?|mobile layouts?)\b/i.test(adv)&&/\b(?:websites?|HTML|pages?|layouts?|JavaScript|designers?)\b/i.test(story))
      return 'I’d bring that attention to detail to your web pages. Before publishing a change, I’d test it on a phone and a desktop and check that the important information is easy to find on both.';
    if(/\b(?:kitchen|chefs?|food preparation)\b/i.test(adv)&&/\b(?:kitchen|chef|food|ingredients|meals?)\b/i.test(story))
      return 'In your kitchen, I’d agree the order of preparation with the chef at the start of each shift and flag any shortages before service begins.';
    if(/\b(?:customer service|customer support|enquiries|complaints)\b/i.test(adv)&&/\b(?:customers?|clients?|enquiries|complaints)\b/i.test(story))
      return 'When handling customer enquiries for your team, I’d make sure each person knows what will happen next and who will get back to them.';
    if(/\b(?:software|developers?|code)\b/i.test(adv)&&/\b(?:automated tests?|unit tests?|code reviews?|debug\w*)\b/i.test(adv)&&/\b(?:code|app|software|tool|website|script|program|Python|JavaScript|Java|programming|testing|bug|web)\b/i.test(story))
      return 'When working on a bug with your team, I’d first reproduce the issue and write a test that catches it. That way, the next person to change the code can check the fix still works.';
    if(p.duty&&!/^work (?:in|as) /i.test(p.duty))return 'One way I could help your team would be to '+lower(p.duty)+'.';
    return 'I’d welcome the chance to discuss how I could contribute to your team.';
  }

  function letter(report,ids=report.ids,notes={}){
    const p=plan(report),role=clean(ids.role),company=clean(ids.company);
    const title=role?'the '+role+(/\b(?:role|position|post)$/i.test(role)?'':' role'):'the advertised role';
    const target=title+(company?' at '+company:'');
    const why=clean(notes.why);
    const goal=objective(inputs.get(report)||'',role);
    let story=clean(notes.story)||p.story;
    const userExample=!!clean(notes.story);
    const parts=['Dear Hiring Manager,'];
    const opening='I’m applying for '+target+'.';
    const wantsMentoring=/\b(?:where I can |want to |like to |and |to )learn(?:ing)? from (?:other |experienced |senior )?(?:developers|engineers|colleagues)\b/i.test(inputs.get(report)||'')&&
      /\b(?:alongside|with|from) (?:experienced|senior) developers\b/i.test(p.advert);
    if(why){
      const reason=sentence(why);
      parts.push(norm(reason).includes(norm(role))&&role&&(!company||norm(reason).includes(norm(company)))?reason:opening+' '+reason);
    }else if(goal){
      parts.push(goal+' '+(wantsMentoring?
        'The chance to work alongside experienced developers is what drew me to '+target+'.':opening));
    }else if(story&&!userExample&&p.context&&overlap(terms(p.context),terms(story))){
      parts.push(story);
      parts.push('I’d like to bring that experience to '+target+(company?', where you ':' and help you ')+p.context.slice(4)+'.');
      story='';
    }else if(story&&!userExample&&impact.test(story)){
      parts.push(story+' I’d like to bring that experience to '+target+'.');
      story='';
    }else{
      parts.push(opening+(p.context?' I saw that '+p.context+'.':''));
    }
    if(story)parts.push(sentence(story));
    if(!p.story&&!userExample){
      if(p.position)parts.push('I’ve worked as '+(/^[aeiou]/i.test(p.position)?'an ':'a ')+p.position.toLowerCase()+'.');
      parts.push('[Describe one specific occasion when you tackled a similar task. What did you do, and who benefited?]');
    }
    if(p.story||userExample||p.position)parts.push(offer(p,clean(notes.story)||p.story||p.position));
    const closing='Thank you for considering my application.'+
      (p.story||userExample?' I’d be happy to talk through my approach in an interview.':' I look forward to hearing from you.');
    parts.push(closing,'Yours faithfully,\n'+(clean(ids.name)||'[Your name]'));
    return parts.join('\n\n');
  }

  // The checklist reviews only the visible text. Neither the template nor
  // the optional answers automatically earn credit. No ATS points are used.
  function reviewLetter(text,report,ids=report.ids){
    const p=plan(report);
    const raw=String(text||'').trim(),unfinished=/\[[^\]\n]{1,500}\]|\{\{[^}]+\}\}|<(?:name|company|role)>|\b(?:insert here|lorem ipsum|TBD)\b/i.test(raw);
    const paragraphs=raw.split(/\n\s*\n/).map(s=>s.trim()).filter(Boolean);
    const body=raw.replace(/^(?:Dear|Hello|Hi)\s+[^\n]*\n/i,'').split(/\n(?:yours (?:sincerely|faithfully)|sincerely|(?:best|kind|warm) regards|regards|best wishes)\b/i)[0]
      .replace(/\[[^\]\n]*\]/g,' ').trim();
    const sentences=body.split(/(?<=[.!?])\s+|\n+/).map(s=>s.trim()).filter(Boolean);
    const normal=' '+norm(body)+' ';
    const named=key=>!!clean(ids[key])&&normal.includes(' '+norm(ids[key])+' ');
    const title=named('role'),firm=named('company');
    const data=sentences.map(s=>{
      const t=terms(s);
      return {s,t,related:overlap(t,p.terms),detail:overlap(t,p.terms)>=2&&p.lines.some(l=>overlap(t,l)>=2)};
    });
    const reasons=data.filter(({s})=>/\b(?:I(?:['’]m| am)? (?:want|enjoy|love|like|care|value|hope|chose|prefer|looking to|keen to|drawn to|interested in|particularly interested|excited about)|I['’]d (?:like|love) to (?:work|return|join|learn|develop|move)|what (?:drew|draws|appeals|attracts|interests)|(?:drew|draws|appeals to|attracted|interests|matters to) me|my (?:goal|aim|motivation)|I(?:['’]m| am) .{1,60}(?:looking|hoping|seeking) to|(?:applying|joining|appeals|role|job|team|opportunity|studio|company).{0,80} because|made me want|I found .{4,70} rewarding)\b/i.test(s));
    const why=reasons.some(({s,related})=>wordCount(s)>=8&&
      /\b(?:because|so (?:that )?I|after|when|ever since|having|my own|reminds me|taught me|made me|as (?:an?|someone)|return to|move (?:from|into)|transition into|I’ve seen|I have seen)\b/i.test(s)&&
      (related>0||/\b(?:return to|move (?:from|into)|my own|taught me|transition into|my previous|my first|my current|I(?:'ve|’ve| have) seen)\b/i.test(s))&&
      !/\b(?:great fit|perfect fit|exciting opportunity|passionate|prestigious|dream job|dynamic team|great (?:company|opportunity)|excellent reputation)\b/i.test(s));
    const skillsList=s=>/\b(?:skills? (?:include|are)|proficient in|knowledge of|my background also includes|your emphasis on|a range of skills|expertise in|skilled in)\b/i.test(s)||((s.match(/,/g)||[]).length>=3&&!impact.test(s)&&!number.test(s));
    const offerRx=/\b(?:I(?:['’]d|['’]ll| would| will| could| can| want to| hope to| plan to)|my (?:first step|approach) would|I aim to|my goal is to)\b/i;
    const offers=data.filter(({s})=>offerRx.test(s)&&!/\b(?:happy to talk|thank you|hearing from you|love to hear)\b/i.test(s));
    const jobDetail=data.some(({s,detail})=>detail&&!skillsList(s)&&wordCount(s)>=6&&
      (/\b(?:you|your|this (?:job|role|post)|the (?:job|role|team)|advert)\b/i.test(s)||
       reasons.some(r=>r.s===s)||!!clean(ids.company)&&norm(s).includes(norm(ids.company))));
    const hasJob=title||firm||data.some(({detail,s})=>detail&&!skillsList(s));
    const examples=data.filter(({s})=>{
      const m=s.replace(/\bI[’']ve /ig,'I have ').match(/\bI\s+(?:(?:have|also|previously|currently|recently|personally|once|then|now)\s+)*(.+)/i);
      return m&&!futureOrNegative.test(s)&&!skillsList(s)&&wordCount(s)>=6&&(pastVerb.test(m[1])||otherPast.test(m[1])||action.test(m[1]));
    });
    const concrete=examples.some(x=>{
      const next=data[data.indexOf(x)+1];
      const outcome=next&&!offerRx.test(next.s)&&/^(?:as a result|this|that|it|these|the (?:result|change|new|team)|we|users|customers|students)\b/i.test(next.s)?next.s:'';
      return [x.s,outcome].some(s=>impact.test(s)||number.test(s)||/\b\d+\+? (?:pupils|learners|subscribers|visitors|participants|suppliers|volunteers|members|attendees)\b/i.test(s)||/\b(?:fell|rose|grew|dropped|went from|fewer|could now|were able to)\b/i.test(s));
    });
    const contribution=offers.some(({s,related})=>related>=1&&wordCount(s)>=8&&
      /\b(?:help|support|apply|bring|start|work|make|turn|use|build|check|ask|test|write|take|show|improve|agree|create|keep|solve|contribute|develop|review|ensure|teach|prepare|deliver|focus|design|reduce|handle|compare|set up|manage|maintain|provide)\b/i.test(s)&&
      !/\b(?:chance to discuss|opportunity to discuss|interview|love to join|happy to discuss)\b/i.test(s));
    const complete=/^(?:dear|hello|hi)\s+\S/im.test(raw)&&/(?:yours (?:sincerely|faithfully)|sincerely|(?:best|kind|warm) regards|regards|best wishes)[,.]?\s+[\p{L}][^\n]{1,90}$/iu.test(raw);
    const readable=wordCount(body)>=45&&wordCount(body)<=400&&paragraphs.length>=4&&paragraphs.every(s=>wordCount(s)<=115)&&!sentences.some(s=>wordCount(s)>43||skillsList(s));
    const checks=[];
    function row(key,label,points,feedback){checks.push({key,label,points,tip:feedback[points]})}
    row('why','Motivation',why?2:reasons.length?1:0,[
      'What made you choose this role? Add one reason in your own words.',
      'Link your interest to something you’ve done or want to change. Why now?',
      'You’ve connected your interest to a personal reason or a career change.'
    ]);
    row('specific','Job or employer',jobDetail&&(title||firm)?2:hasJob?1:0,[
      'Name the role and a specific task, product or group of people in the advert.',
      'Would the letter still fit if you swapped the employer’s name? Mention one detail of their work.',
      'The letter names the role or employer and refers to specific work in the advert.'
    ]);
    row('example','Example and impact',concrete?2:examples.length?1:0,[
      'Describe one thing you did. A project, placement or voluntary role counts.',
      'What changed, or who used your work? A concrete outcome can be as helpful as a number.',
      'There’s a personal action with an outcome or a sense of scale. Check that the details are accurate.'
    ]);
    row('offer','Contribution',contribution&&examples.length?2:offers.length?1:0,[
      'What would you do for this team? Choose one responsibility from the advert.',
      'Connect your example to a specific step you’d take in the role.',
      'You’ve included a personal example and a practical way you could help with the advertised work.'
    ]);
    row('clarity','Clarity and finish',!body||unfinished?0:complete&&readable?2:1,[
      unfinished?'Replace the unfinished prompts before sending the letter.':'Write your letter before checking the structure.',
      !complete?'Include a greeting, a sign-off and your name.':sentences.some(skillsList)?'Replace the skills list with a short example of one skill in use.':wordCount(body)<45?'Add enough context to explain your example.':'Use short paragraphs and trim long sentences or repeated points.',
      'The greeting, paragraph lengths and sign-off look complete. Read it aloud and proofread before sending.'
    ]);
    return {checks,unfinished,score:checks.reduce((n,c)=>n+c.points,0)};
  }
  return {attach,letter,reviewLetter,example:report=>plan(report).story};
}
if(typeof module!=='undefined'&&module.exports)module.exports=createCoverLetters;
