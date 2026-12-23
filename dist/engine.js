'use strict';

/* Deterministic text comparison. Every score and suggestion can be traced to a term,
   a CV heading or a line in the two source documents. No services are called. */
const CVEngine = (() => {
  const sample = {
    cv: 'Alex Morgan\nLiverpool | alex.morgan@example.com | 07700 900 412\n\nProfile\nI build booking systems and learning tools for small teams.\n\nSkills\nJavaScript, React, HTML, CSS, Python, SQL, GitHub, Agile, REST APIs\nBranching and pull requests\nTesting and debugging\n\nExperience\nJunior Web Developer | Harbour Digital | 2023 – Present\n• Built a React booking form that reduced incomplete requests by 28%.\n• Developed REST APIs in Python and used SQL to track bookings across six venues.\n• Worked with designers to improve mobile layouts using HTML and CSS.\n• Reviewed code with two junior colleagues and documented changes on GitHub.\n\nProjects\n• Created a JavaScript revision tool for 120 students and collected feedback in weekly sessions.\n\nEducation\nBSc Software Engineering, 2022',
    job: 'Junior Software Developer\nNorthbank Studio | Liverpool\n\nWe build booking software for local venues. Our developers work in small teams and ship improvements every week.\n\nEssential skills\n• Build responsive web applications with JavaScript, React, HTML and CSS.\n• Develop and maintain REST APIs using Python and SQL.\n• Use Git for version control and participate in code reviews.\n• Write unit tests and troubleshoot issues before release.\n\nDesirable skills\n• Familiarity with TypeScript, Docker and Agile delivery.\n• Experience with accessibility standards.'
  };
  const wordCount = v => (v.trim().match(/\S+/gu)||[]).length;
  // A job copied as Markdown must carry the same section weights as plain text.
  function cleanAdvert(text){
    return text.replace(/\r\n?/g,'\n').split('\n').map(line=>line.trim()
      .replace(/^#{1,6}\s+/,'').replace(/\\\s*$/,'')
      .replace(/\*\*([^*\n]+)\*\*|__([^_\n]+)__/g,(_,a,b)=>a||b)
      .replace(/^\s*[•▪●*-]\s+/,'').trim()).join('\n').trim();
  }
  const lineClean = s => s.replace(/^\s*(?:[•·●▪■◆‣►◦*–—-]|\d+[.)])\s*/,'').replace(/\s+/g,' ').trim();
  const lines = s => s.split(/[\r\n•▪●‣]+/).map(lineClean).filter(Boolean);
  const words = s => s.normalize('NFKC').toLowerCase()
    .replace(/\b(node|react|next|vue|express|angular)\.js\b/g,'$1js').replace(/[\u2018\u2019']/g,'').replace(/\b(organis|optimis|analys|prioritis|specialis|automatis|customis|modernis)(?=[aei])/g,(_,a)=>a.slice(0,-1)+'z')
    .replace(/behaviour/g,'behavior').replace(/\bcolour/g,'color').replace(/\bcentre(s?)\b/g,'center$1')
    .replace(/\b(\d+)\s*\+\s*(?=years?)/g,'$1 ').replace(/\.net\b/g,' dotnet ').replace(/c\+\+/g,'cplusplus').replace(/c#/g,'csharp').replace(/f#/g,'fsharp')
    .replace(/&/g,' and ').replace(/[^\p{L}\p{N}]+/gu,' ').trim().split(/\s+/).filter(Boolean);
  function root(w){
    if(w==='apis')return 'api';
    if (/^(?:css|sass|business|access|sales|analytics|operations|economics|mathematics|physics|logistics|aws|js|html|ios|analysis|kubernetes|postgres|ci|news|communications|design|windows|statistics|dynamics|linux|cplusplus|canvas|powerapps|devops|process|systems administration)$/.test(w))return w;
    if (w.length>4 && w.endsWith('ies'))return w.slice(0,-3)+'y';
    if (w.length>4 && /(?:sses|ches|shes|xes|zes)$/.test(w))return w.slice(0,-2);
    if (w.length>3 && !/(?:us|ss|is)$/.test(w) && w.endsWith('s'))return w.slice(0,-1);
    return w;
  }
  const norm = s => words(s).map(root).join(' ');
  const pad = s => ' '+norm(s)+' ';
  const includes = (s,term) => s.includes(' '+term+' ');
  const has = (s,k) => k.forms.some(t=>includes(s,t));
  const dictionary = [
    'JavaScript|JS|ECMAScript',
    'TypeScript|TS',
    'Java',
    'Python',
    'PHP',
    'C#|C sharp',
    'C++|C plus plus',
    '.NET|ASP.NET|dotnet core',
    'Ruby',
    'Rails|Ruby on Rails',
    'Kotlin',
    'Swift',
    'Scala',
    'Rust',
    'Go|Golang',
    'Dart',
    'MATLAB',
    'R programming|R language',
    'React|React.js|ReactJS',
    'Angular|AngularJS',
    'Vue|Vue.js|VueJS',
    'Svelte',
    'Next.js|NextJS',
    'Node.js|NodeJS|Node',
    'Express.js|ExpressJS|Express framework',
    'jQuery',
    'HTML|HTML5',
    'CSS|CSS3',
    'Sass|SCSS',
    'Tailwind CSS|Tailwind',
    'Bootstrap',
    'Django',
    'FastAPI',
    'Flask',
    'Spring Boot',
    'Laravel',
    'WordPress',
    'Shopify',
    'Android',
    'iOS',
    'Flutter',
    'React Native',
    'Unity',
    'Unreal Engine',
    'SQL|Structured Query Language',
    'MySQL',
    'PostgreSQL|Postgres',
    'SQL Server|MSSQL',
    'NoSQL',
    'MongoDB',
    'Redis',
    'Oracle',
    'SQLite',
    'Relational databases|RDBMS',
    'Database design',
    'Data modelling|data modeling',
    'REST APIs|RESTful APIs|RESTful services|RESTful|REST API development|REST services',
    'APIs|application programming interfaces',
    'GraphQL',
    'JSON',
    'XML',
    'Microservices',
    'Version control|source control|Git',
    'Git',
    'GitHub',
    'GitLab',
    'Bitbucket',
    'Agile|agile methodologies|agile methods',
    'Scrum',
    'Kanban',
    'Jira',
    'Confluence',
    'Sprint planning',
    'Code reviews|peer code reviews|reviewed code|review code|reviewing code',
    'Pair programming',
    'Debugging|debug|debugged|bug fixing|fixed bugs',
    'Unit testing|unit tests|unit tested|unit test',
    'Integration testing|integration tests',
    'Automated testing|test automation|automated tests',
    'Manual testing',
    'Test cases',
    'TDD|test driven development',
    'Selenium',
    'Cypress',
    'Playwright',
    'Jest',
    'JUnit',
    'pytest',
    'QA|quality assurance',
    'CI/CD|continuous integration|continuous delivery|continuous deployment',
    'GitHub Actions',
    'Jenkins',
    'Docker',
    'Kubernetes|k8s',
    'Terraform',
    'DevOps',
    'AWS|Amazon Web Services',
    'Azure|Microsoft Azure',
    'GCP|Google Cloud Platform|Google Cloud',
    'Cloud computing',
    'Linux',
    'Unix',
    'Windows Server',
    'macOS',
    'PowerShell',
    'Bash',
    'Active Directory|Entra ID',
    'Microsoft 365|Office 365|M365|O365',
    'Microsoft Office|MS Office|Office suite|Microsoft Office suite|MS Office suite',
    'SharePoint',
    'Microsoft Teams|MS Teams',
    'Outlook',
    'Excel|Microsoft Excel|MS Excel',
    'Word|Microsoft Word|MS Word',
    'PowerPoint',
    'Access database|MS Access|Microsoft Access',
    'Google Workspace|G Suite',
    'Google Sheets',
    'Google Docs',
    'Power BI|PowerBI',
    'Tableau',
    'Looker',
    'Power Query',
    'DAX',
    'VBA',
    'Pivot tables|pivottables',
    'VLOOKUP',
    'XLOOKUP',
    'Data analysis|data analytics|analysed data|analyzed data|analyse data|analyze data',
    'Data visualisation|data visualization',
    'Data entry|entering data',
    'Data quality',
    'Data protection',
    'Data science',
    'Machine learning|ML',
    'Artificial intelligence|AI',
    'NLP|natural language processing',
    'ETL',
    'Snowflake',
    'Spark',
    'Pandas',
    'NumPy',
    'Statistical analysis',
    'Dashboards',
    'Reporting|reports|report writing',
    'Forecasting|forecasts',
    'Automation|automating|automated',
    'Documentation|documented',
    'Cyber security|cybersecurity|information security',
    'Network security',
    'Networking|computer networks',
    'TCP/IP',
    'DNS',
    'DHCP',
    'IT support|technical support|helpdesk|help desk|service desk',
    'Troubleshooting|troubleshoot|troubleshot',
    'ITIL',
    'ServiceNow',
    'Ticketing systems|ticketing',
    'Hardware',
    'Software development|software engineering',
    'Computer science',
    'Web development',
    'Responsive design|responsive web design|responsive websites|responsive web applications|responsive layouts',
    'Accessibility|WCAG|accessible design',
    'UX|user experience',
    'UI|user interface',
    'User research',
    'Usability testing',
    'Prototyping|prototypes',
    'Wireframing|wireframes',
    'Figma',
    'Sketch',
    'Adobe Creative Suite|Adobe Creative Cloud',
    'Photoshop',
    'Illustrator',
    'InDesign',
    'Canva',
    'Graphic design',
    'Product design',
    'Branding',
    'Video editing',
    'Content creation|create content|creating content',
    'Copywriting|writing copy',
    'Content management|CMS',
    'SEO|search engine optimisation',
    'PPC|pay per click',
    'Social media',
    'Email marketing',
    'Digital marketing',
    'Market research',
    'Campaign management|marketing campaigns',
    'Google Analytics|GA4',
    'Google Ads',
    'Mailchimp',
    'CRM|customer relationship management',
    'Salesforce',
    'HubSpot',
    'B2B',
    'B2C',
    'Sales',
    'Lead generation',
    'Account management',
    'Business development',
    'Customer service|customer care|customer support|client support|customer services',
    'Customer experience',
    'Client relationships|customer relationships',
    'Complaint handling|handling complaints|resolved complaints|resolve complaints',
    'Customer enquiries|customer inquiries|deal with enquiries|handle enquiries|handling enquiries|dealing with enquiries',
    'Cash handling|handling cash|handled cash|handle cash|till operation|operating a till|operate a till|cash register',
    'Point of sale|POS|EPOS',
    'Stock control|stock management|inventory management|stock checks',
    'Merchandising',
    'Retail',
    'Hospitality',
    'Food safety',
    'Food hygiene',
    'Prep chef|preparation chef',
    'Kitchen porter|kitchen assistant',
    'Barista',
    'Event management|event planning',
    'Reservations|reservation management|booking management|manage bookings',
    'Telephone manner|phone etiquette',
    'Administration|administrative support|admin support',
    'Diary management|calendar management',
    'Scheduling|scheduled|schedules',
    'Minute taking|taking minutes',
    'Record keeping|maintaining records|maintained records',
    'Filing',
    'Reception',
    'Payroll',
    'Bookkeeping',
    'Accounts payable',
    'Accounts receivable',
    'Financial reporting',
    'Financial analysis',
    'Reconciliation|reconciling|reconciled',
    'Budgeting|budget management|manage budgets|managed budgets|budgets',
    'Invoicing|invoices',
    'Audit|auditing',
    'VAT',
    'Tax',
    'Sage',
    'Xero',
    'QuickBooks',
    'SAP',
    'ERP',
    'ACCA',
    'CIMA',
    'AAT',
    'Purchasing',
    'Procurement',
    'Contract management|managing contracts',
    'Supply chain',
    'Logistics',
    'Warehousing|warehouse',
    'Forklift',
    'Dispatch',
    'Driving licence|driving license|drivers license|drivers licence',
    'Delivery driving',
    'Quality control',
    'Manufacturing',
    'Lean',
    'Six Sigma',
    'AutoCAD',
    'CAD',
    'SolidWorks',
    'BIM',
    'Revit',
    'Electrical',
    'Mechanical',
    'Maintenance|maintaining equipment',
    'Construction',
    'Health and safety|HSE|occupational safety',
    'Risk assessment',
    'Risk management',
    'First aid',
    'COSHH',
    'Compliance',
    'GDPR',
    'Confidentiality',
    'Safeguarding',
    'DBS|disclosure and barring service',
    'Ofsted',
    'Teaching|taught|teach|teaching skills',
    'Tutoring|tutored',
    'Classroom management|behaviour management',
    'Lesson planning|planning lessons|planned lessons|plan lessons',
    'Curriculum development|curriculum design|developing curricula',
    'Assessment|assessing|assessed',
    'Marking|marked assignments',
    'Differentiation|differentiated',
    'Inclusive practice|inclusive teaching',
    'SEND|special educational needs|SEN',
    'Pastoral care|pastoral support',
    'Student support|supporting students',
    'Learning support',
    'Further education',
    'Higher education',
    'BTEC',
    'PGCE',
    'QTS|qualified teacher status',
    'Maths|mathematics|math',
    'English',
    'GCSE',
    'NVQ',
    'NHS',
    'Nursing|nurse',
    'Patient care|patient support',
    'Personal care',
    'Care plans|care planning',
    'Care work',
    'Medication administration',
    'Clinical practice',
    'Mental health',
    'Social care',
    'Childcare',
    'Empathy|empathetic',
    'Active listening',
    'Project management|manage projects|managed projects|managing projects',
    'Product management',
    'Project planning',
    'Roadmaps',
    'Stakeholder management|stakeholder engagement|managing stakeholders|work with stakeholders|managed stakeholders|stakeholders including',
    'Requirements gathering|gathering requirements|gathered requirements|gather requirements|define requirements|define the requirements',
    'Business analysis',
    'Process improvement|continuous improvement|improving processes',
    'Change management',
    'People management|line management|team management|managed a team|manage a team',
    'Leadership|led a team|team leader|leading a team',
    'Mentoring|mentor|mentored',
    'Coaching|coached',
    'Training|trained',
    'Recruitment|recruiting|hiring',
    'Onboarding',
    'Human resources|HR',
    'Conflict resolution',
    'Negotiation|negotiating|negotiated',
    'Strategic planning',
    'Decision making',
    'Communication|communicate|communicating|communicated|communications',
    'Written communication',
    'Verbal communication|oral communication',
    'Presentation skills|presentations|presented',
    'Teamwork|team work|team player|work in a team|worked in a team|worked alongside|work alongside',
    'Collaboration|collaborative|collaborated|collaborate|worked with|work closely with',
    'Cross-functional teams|cross functional',
    'Time management|managing time',
    'Organisation skills|organisational skills|organised|organized|organization skills',
    'Attention to detail|detail oriented',
    'Problem solving|solve problems|solving problems|problem solver|solved problems|problem decomposition|break down problems|broke down problems|break down requirements into|broke down requirements into',
    'Critical thinking',
    'Analytical skills|analytical thinking',
    'Adaptability|adaptable',
    'Multitasking|multi tasking',
    'Prioritisation|prioritise|prioritising|prioritize|prioritised|prioritized',
    'Research|researched',
    'Editing|edited',
    'Proofreading|proofread',
    'Translation|translating',
    'Spanish',
    'French',
    'German',
    'Mandarin',
    'Order taking|take orders|taking orders|took orders',
    'Serving drinks|serve drinks|served drinks',
    'Cleaning|cleaned|clean tables|cleaning tables',
    'Guest service|guest relations|welcome guests|greet guests|welcome arriving guests',
    'Stock replenishment|restocking|restock|restocked',
    'Food preparation|food prep|prepare food|preparing food',
    'Table service|waiting tables',
    'Colour theory',
    'Design systems',
    'Social work',
    'Child development',
    'Phonics',
    'Behaviour support',
    'Learning plans',
    'Student engagement',
    'Learning outcomes',
    'Behavioural support',
    'Record management',
    'Document control',
    'CAD drawings',
    'Quality management',
    'Electrical installation',
    'Warranty claims',
    'Financial modelling',
    'Data engineering',
    'Data pipelines',
    'Data cleaning',
    'Data migration',
    'Business intelligence',
    'Feature engineering',
    'Data mining',
    'Data governance',
    'Computer vision',
    'Deep learning',
    'Large language models|LLMs',
    'Machine learning operations|MLOps',
    'Firebase',
    'Supabase',
    'MongoDB Atlas',
    'Redis',
    'Jupyter',
    'Pandas',
    'Power Apps',
    'Dynamics 365',
    'Object-oriented programming|OOP|object oriented design',
    'Data structures',
    'Algorithms',
    'Web applications|web apps|web application development',
    'Web services',
    'Front-end development|frontend development',
    'Back-end development|backend development',
    'Full-stack development|fullstack development',
    'Containers|containerisation',
    'Software testing',
    'Manual handling',
    'COSHH',
    'Table management',
    'Resource planning',
    'Financial statements',
    'Cost control',
    'Cost estimates|cost estimating',
    'Vendor management',
    'Performance monitoring',
    'Cash flow',
    'Business planning',
    'Public speaking',
    'Proof of concept',
    'User testing',
    'Google Ads',
    'Bid writing',
    'Content strategy',
    'Social media management',
    'Visual merchandising',
    'Lead nurturing',
    'Public relations|PR',
    'Customer retention',
    'Qualification checks',
    'Fundraising',
    'Facilities management',
    'Events management',
    'Counselling|counseling',
    'Engagement strategy',
    'Digital literacy',
    'Curriculum planning',
    'Mark schemes',
    'Assessment design'
  ].filter((line,i,all)=>all.indexOf(line)===i).map(line=>{
    const [name,...aliases] = line.split('|');
    return {name,forms:[...new Set([name,...aliases].map(norm))]};
  });
  const stop = new Set(words('a about are am was were be been can did does during every holds holding let join learn like take takes act ensures carry perform passion want day our hours without ability manages manager completed continuous welcoming seeking required plus needs likes made small large move ready high above accordance across activities activity additional advantage after all along already also always an and annual any anyone anything application applicant apply applying area as at available back background based because become before being below benefit best between both bring build building business busy but by candidate career challenges change changing client colleague come commitment committed company competitive complete complex confident consider contact contribute core could create creating current customer daily deliver delivering demonstrate demonstrated description design desirable detail develop developing development different directly do doing duties duty each effective effectively either employee employer end ensure ensuring environment equal essential even everyone excellent exciting experience experienced expertise expert fantastic fast fast-paced field find first flexibility flexible focus following for form from full fully further future gain general get give go good great has have having help helping here highly holder how hybrid ideal ideally if implement implementing improve improving in include includes including independent independently individual information initiative innovative interested into involve involves is it its job key knowledge known learning level location looking make making manage managing many may meet minimum more most motivated much must necessary need needed new next nice now of offer office on ongoing only open opportunities opportunity optional or organisation other out over own paid part participate passionate people per person personal place please position positive possible practical prefer preferred previous primary proactive process product professional project provide providing proven quality qualification relevant remote require requirement responsibility responsible right role salary same self senior service should skills skill some someone sound specialist specific staff standard strong successful such suitable support supporting sure tasks team technical than that the their them then these they this those through time to together tool top track type understanding us use used using value way we well what when where which while who why will with within work worker working would year you youll your youre able lead leading hands results related range various closely industry dynamic extra deliverables solutions systems recent expected solid requirements responsibilities bonus qualifications talented robust roles achieve hard understand tools attention applicants click read send contract employment permanent london liverpool manchester united kingdom uk ireland city onsite posted posting advert cv resume section week month impact demonstrable proficiency proficient competent degree equivalent familiarity familiar comfortable focused exposure').map(root));
  const nonJob=/^(?:about (?:us|the company)|what we offer|(?:our |employee )?benefits?|what you(?:’|')ll get|why (?:join|work)|diversity|equal opportunit|how to apply|application process|perks|salary (?:and|&)|rewards|about (?:this|our) (?:business|company))\b/i;
  const heading=/^(?:the role|your role|about (?:you|the role)|what (?:you|we)|responsibilities|duties|(?:key |main |core |minimum |technical |person |desired |essential |desirable |required |preferred )?(?:requirements|responsibilities|criteria|skills|qualifications|experience|specification)|must[- ]haves?|nice[- ]to[- ]haves?|essential|desirable|preferred|bonus|you will|what you'll do|who you are)\b/i;
  const optional=/\b(?:prefer(?:red|able|ably)?|desirable|optional|advantage(?:ous)?|bonus|would be a plus|a plus|ideally|nice[- ]to[- ]have|helpful)\b/i;
  const essential=/\b(?:essential|must|required|requirements?|minimum|mandatory|need to|necessary|you will need|you’ll need|you should have)\b/i;
  const skipLine=/^(?:location|company|employer|role|job title|title|salary|pay|contract|hours|reports to|application deadline|closing date|salary range|department|contact)\s*[:\-]|^(?:£|\$|€)|(?:equal opportunities employer|race,|regardless of|sexual orientation|religion|protected characteristic|paid holiday|annual leave|pension scheme|send (?:us )?your cv|right to work)/i;
  function identify(job,cv){
    const jl=lines(job), cl=lines(cv);
    const explicit=jl.find(l=>/^(job title|position|title|role)\s*[:\-]/i.test(l));
    const first=(explicit||jl[0]||'').replace(/^(job title|title|position|role)\s*[:\-]\s*/i,'');
    const jobNames=/\b(?:developer|engineer|programmer|manager|analyst|assistant|lead|teacher|lecturer|nurse|practitioner|specialist|consultant|officer|adviser|advisor|coordinator|administrator|apprentice|representative|supervisor|executive|associate|agent|scientist|architect|designer|chef|barista|technician|worker|receptionist|clerk|writer|editor|director|accountant|driver|trainer|tutor|recruiter|support|researcher|cashier|planner|mechanic|partner|lawyer|solicitor|cleaner|electrician|marketer|operator|tester|leader|porter|carer|waiter|waitress|supporter|baker|steward|handler|auditor|scientist|controller|mechanic|counsellor|trainer|dentist|pharmacist|superintendent|guard|surveyor|physiotherapist|bartender|bookkeeper|recruiter|animator|producer|artist|co-ordinator|coordinator|consultant)\b/i;
    const parts=first.split(/\s+(?:at|@|[-–—|])\s+|\s*\|\s*/i);
    const titleClean = s => s.replace(/^(?:we(?:'re| are) |our team is |currently )?(?:looking for|seeking|hiring|recruiting(?: for)?)\s+(?:an? )?/i,'').split(/\s+(?:to|with|for|who|will|is|needed|wanted|required|must|based|in)\s+|[:,;.!?]\s+/i)[0].replace(/\s+(?:wanted|needed|required)$/i,'').replace(/[.,:!]+$/,'').trim();
    let role=titleClean(parts[0]||'');
    if (!role || role.length>70 || wordCount(role)>9 || (!explicit && !jobNames.test(role))) {
      const candidate=job.match(/(?:looking for|seeking|hiring|recruiting(?: for)?)\s+(?:an? )?([^.\n,;]{3,75})/i);
      role=candidate?titleClean(candidate[1].split(/\s+at\s+/i)[0]):'';
      if (!jobNames.test(role))role='';
    }
    const companyLabel=jl.find(l=>/^(?:company|employer|organisation|organization)\s*[:\-]/i.test(l));
    let company=companyLabel?companyLabel.replace(/^(?:company|employer|organisation|organization)\s*[:\-]\s*/i,''):(/\s+(?:at|@)\s+/i.test(first)?parts[1]:'');
    if(!company && jl[1] && /\s+\|\s+/.test(jl[1]) && !skipLine.test(jl[1]) && !heading.test(jl[1]))company=jl[1].split('|')[0].trim();
    if(!company && jl[1] && /\b(?:ltd|plc|limited|inc|llc|group|studio|college|school|university|trust)\.?$/i.test(jl[1]))company=jl[1];
    if(!company && parts[1] && /\b(?:ltd|plc|limited|inc|llc|group|studio|college|school|trust)\.?$/i.test(parts[1]))company=parts[1];
    company=(company||'').split(/\s+(?:is|are|we|you|in|to|with|for|will)\s+|[|,;]|\.\s+/i)[0].replace(/[.:]$/,'').trim();
    if(wordCount(company)>7||company.length>65||/^(?:remote|hybrid|full time|liverpool|london|manchester|uk)$/i.test(company))company='';
    let name=(cl[0]||'').split(/[\s]*[|·•,–—]|\s+-\s+|\s+(?=\+?\d)|\s+\S+@/)[0].replace(/^(?:name|cv)\s*:\s*/i,'').trim();
    if (!/^[\p{L}][\p{L}’'.-]*(?:\s+[\p{L}][\p{L}’'.-]*){1,3}$/u.test(name)||jobNames.test(name)||/\b(?:cv|vitae|summary|skills|profile|resume|experience|education|professional|personal|technical|i|my|worked|developed|built|project)\b/i.test(name))name='';
    return {role,company,name};
  }
  function jobLines(job,ids) {
    let category='core';
    const list=[];
    for(const [ix,line] of lines(job).entries()){
      if(skipLine.test(line)||line===ids.company|| (ids.company && line.startsWith(ids.company+' |')))continue;
      if(nonJob.test(line)){category='skip';continue}
      if(heading.test(line)&&line.length<100 && (!/^experience\b/i.test(line)||/^experience(?:\s*:|$)/i.test(line))){
        category=optional.test(line)?'optional':essential.test(line)?'essential':'core';
      }
      if(category==='skip' && !/^(?:must|you will|you must|required|essential|we are looking|you'll need)\b/i.test(line))continue;
      for(const sentence of line.split(/(?<=[.!?;])\s+|\s+(?=nice to have\b|desirable\b|preferred\b|essential\b)\s*:/i)){
        const part = sentence.trim();
        const force=essential.test(part.replace(/\b(?:software|business|technical|customer|client|user|project|design|product|stakeholder)\s+requirements?\b/ig,''));
        const kind=optional.test(part)?'optional':force?'essential':category==='skip'?'core':category;
        list.push({line:part,n:pad(part),kind,priority:kind==='essential'?3:kind==='core'?2:1,first:ix===0});
      }
    }
    return list;
  }

  const activity=/\b(?:achieved|adapted|administered|advised|analysed|analyzed|applied|arranged|assessed|assisted|authored|automated|built|cared|carried|coached|collaborated|communicated|completed|conducted|configured|contributed|coordinated|created|cut|debugged|decreased|delivered|deployed|designed|developed|documented|drove|edited|enabled|ensured|established|evaluated|expanded|facilitated|fixed|grew|handled|helped|identified|implemented|improved|increased|installed|introduced|launched|led|liaised|maintained|managed|mentored|monitored|negotiated|operated|optimised|optimized|organised|organized|oversaw|owned|partnered|performed|planned|prepared|presented|processed|produced|programmed|provided|raised|ran|recorded|recruited|reduced|reported|researched|resolved|reviewed|saved|scheduled|served|sold|streamlined|supported|taught|tested|trained|troubleshot|updated|used|worked|wrote|build|create|deliver|design|develop|maintain|manage|provide|teach|work|support|leading|developing|managing|delivering|responsible for)\b/i;
  const pastVerb=/^(?:achieved|adapted|administered|advised|analysed|analyzed|applied|arranged|assessed|assisted|authored|automated|built|cared|carried|coached|collaborated|communicated|completed|conducted|configured|contributed|coordinated|created|cut|debugged|decreased|delivered|deployed|designed|developed|documented|drove|edited|enabled|ensured|established|evaluated|expanded|facilitated|fixed|grew|handled|helped|identified|implemented|improved|increased|installed|introduced|launched|led|liaised|maintained|managed|mentored|monitored|negotiated|operated|optimised|optimized|organised|organized|oversaw|owned|partnered|performed|planned|prepared|presented|processed|produced|programmed|provided|raised|ran|recorded|recruited|reduced|reported|researched|resolved|reviewed|saved|scheduled|served|sold|streamlined|supported|taught|tested|trained|troubleshot|updated|used|worked|wrote)\b/i;
  const number=/\d+(?:[.,]\d+)?\s*%|[£$€]\s?\d+|\b\d{1,3}(?:,\d{3})*\s*\+?\s+(?:users|clients|projects|customers|people|students|hours|minutes|months|days|sites|schools|teams|colleagues|reports|sales|requests|tickets|bookings|visits|errors|cases|orders|staff|stores|venues|lessons|employees|patients|annually|per)\b/i;
  const badClaim=/(?:^| )(?:no|not|never|without|lack|lacking|havent|dont|cannot|limited|unfamiliar)(?: (?:yet|any|prior|used|using|use|worked|work|with|experience|exposure|knowledge|have|of|in|skill|know|practical|commercial|professional|familiar|a|to|and)){0,7} $/;
  function supported(s,k) {
    return k.forms.some(t=>{
      const idx=s.indexOf(' '+t+' ');
      return idx>=0 && !badClaim.test(s.slice(Math.max(0,idx-90),idx+1)) && !/^ (?:not yet|no experience|unfamiliar)\b/.test(s.slice(idx+t.length+1));
    });
  }
  function cvLines(cv) {
    return lines(cv).flatMap(line=>line.split(/(?<=[.!?])\s+(?=[A-Z])/))
      .filter(line=>!/^(?:target(?: role)?\s*:|(?:I am |I’m |I'm )?(?:applying for|seeking|looking for) (?:the |an? )?)/i.test(line))
      .filter(line=>!/^(?:students|learners|colleagues|clients|pupils) (?:I|we) (?:have |had )?(?:taught|trained|supported|helped|mentored)\b/i.test(line))
      .map(line=>{
      const n=pad(line),len=wordCount(line);
      const evidence=len>=5 && !/^(?:tools|skills|technologies|competencies|languages|key skills|technical skills)\s*[:|]/i.test(line) &&
        !/\b(?:aim to|hope to|looking to|seeking to|want to|learning to|plan to|wish to|never|haven't|have not)\b/i.test(line) &&
        (activity.test(line)||/^(?:I )?(?:collaborate|collaborating|teach|built|write|maintain|troubleshoot|mentor|coordinate|break down|translate|use|review|debug|test|apply|participate|participated|define|prepare|explain|follow|followed|monitor|rotate|check|checked|record|plan|prioritise|prioritised|prioritize|prioritized|communicate)\b/i.test(line)) && !/@|https?:\/\//.test(line);
      return {line,n,evidence,measured:evidence&&number.test(line),letter:evidence&&len<46&&line.length<=260&&/^(?:I\s|[A-Z])/i.test(line)&&(pastVerb.test(line)||/^I\s+\w+/i.test(line))&&!/[|;<>[\]]|\b(?:want|would like|hope to|looking for|seeking|applying)\b/i.test(line)};
    });
  }
  const genericSkip = new Set(words('essential reliable motivated confidence willing demonstrate company flexible effective whilst quality build pay fast implement improve positive ensure manage via all employer get excellent organised individuals overview contribute approach england people responsibility targets independently duties proven availability good knowledge understanding successful based senior domain grow offer knack innovative qualified perform desirable advantage attention detail development platforms ensuring deadlines supporting looking requirements advert support time able technologies values seeking key conditions passionate exciting computer software engineer engineering developer junior experienced experience skilled communication strong standards existing multiple solutions release before after audience commitment dependent hold new role job location creating maintaining research meet required salaries basic modern proficient ideally prior shared collaboratively currently require requires collaborate backgrounds across using work processes understand including technical organisation global different related person ambitious workplace practical deliver achieve internal external leader service creative high join broad maintain technology level client clients responsible years reports project products delivered collect day daily position preferred designing interest at least plus developing working expectation will variety directly facilitate tasks companies awesome industry pace drive interpersonal follow fast-paced help demonstrated familiar inclusive candidate major meetings days weeks their our opportunities system communicate benefits amazing extensive additional front back end full stack unique participation closely building ongoing timely apply hours financial starting employment environment roles range ability learn focussed such please competencies and team members local small ideal growing problem solving appropriate efficient policies opportunity other applicant receive applications delivery study success processing tools education qualification relevant description paid training university best staff careers skills month operational manager motivate attractive profile field salary learning awareness recruitment every dynamic rely').map(root));
  function requirements(entries,ids) {
    const result=[],seen=new Set(words((ids.company||'')+' '+(ids.role||'')).map(root));
    for(const item of dictionary){
      const found=entries.filter(l=>has(l.n,item) && !(item.name==='Retail'&&/\bretail bank(?:ing)?\b/i.test(l.line)) && !(item.name==='Go' && !/\b(?:Golang|Go)\b/.test(l.line)) && !(item.name==='Word' && !/\bWord\b/.test(l.line)&&!/\b(?:ms|microsoft) word\b/i.test(l.line)));
      if(!found.length)continue;
      if(item.name==='Version control'&&!found.some(l=>/\b(?:version|source) control\b/i.test(l.line)))continue;
      const best=found.reduce((a,b)=>a.priority>=b.priority?a:b);
      result.push({...item,kind:best.kind,weight:best.priority,source:best.line,freq:found.length});
      item.forms.forEach(p=>p.split(' ').forEach(t=>seen.add(t)));
    }
    const unique=result.filter(k=>!result.some(other=>other!==k && other.forms.some(f=>k.forms.some(t=>f!==t&&includes(' '+f+' ',t))) && k.forms.every(t=>!entries.some(l=>{
      let n=l.n;
      for(const f of other.forms)n=n.replaceAll(' '+f+' ',' ');
      return includes(n,t);
    }))));
    // Unfamiliar tools, qualifications and industry vocabulary outside the curated lexicon.
    const other=new Map();
    for(const row of entries){
      if((row.first&&ids.role&&wordCount(row.line)<8 && !/[:,]/.test(row.line))||/@|https?:/.test(row.line))continue;
      const tokens=words(row.line);
      const spelled=new Map();
      for(const match of row.line.match(/[\p{L}\d]+/gu)||[]){
        const base=norm(match);
        if(!spelled.has(base))spelled.set(base,match);
      }
      for(const raw of new Set(tokens)){
        const k=root(raw);
        if(k.length<3||k.length>29||!/^\p{L}/u.test(k)||seen.has(k)||stop.has(k)||genericSkip.has(k)||/^(?:mon|tues|wednes|thurs|fri|satur|sun)day$/.test(k))continue;
        const a=other.get(k)||{name:raw,spelling:spelled.get(k)||raw,short:tokens.length<6,forms:[k],freq:0,weight:0,kind:row.kind,source:row.line,extra:true};
        a.freq++;
        if(row.priority>a.weight){a.source=row.line;a.weight=row.priority;a.kind=row.kind}
        other.set(k,a);
      }
    }
    const extras=[];
    for(const t of other.values()){
      if(/^(?:one|least|either|such|write|wrote|written|writing|contribute|troubleshoot|participate|collaborate|perform|assist|help|provide|deliver|create|develop|maintain|clean|efficient|pages?|campaign|bank|chef|porter|kitchen)$/i.test(t.name))continue;
      const spelling=t.spelling;
      t.special=/^[A-Z]{2,}\d*$|^[a-zA-Z]+[0-9]+|^[A-Z][a-z]+\w*[A-Z]/.test(spelling);

      t.name=t.special?spelling:spelling[0].toUpperCase()+spelling.slice(1).toLowerCase();
      if(t.special||t.freq>1||unique.length<4||t.short&&!unique.some(a=>a.source===t.source))extras.push(t);
    }
    extras.sort((a,b)=>(Number(b.special)*5+b.freq+Number(b.short)*2+b.weight)-(Number(a.special)*5+a.freq+Number(a.short)*2+a.weight));
    const selected=unique.concat(extras.slice(0,unique.length>=4?4:Math.max(5,12-unique.length)));
    return selected.sort((a,b)=>b.weight-a.weight||b.freq-a.freq||Number(!!a.extra)-Number(!!b.extra)).slice(0,36);
  }
  // A choice in the advert is one criterion. The CV and letter must name
  // only the alternative the applicant actually demonstrates.
  function groupChoices(items){
    const removed=new Set();
    for(const source of new Set(items.map(k=>k.source).filter(s=>/\bor\b/i.test(s)))){
      const degree=/\bdegree in\b/i.test(source);
      const parts=source.replace(/,\s*or\b/ig,' or ').split(/(\s+\b(?:and\/)?or\b\s+|,)/i);
      const terms=items.filter(k=>!k.extra&&has(pad(source),k));
      const at=(i,side)=>terms.find(k=>k.forms.some(t=>side==='left'?pad(parts[i]).endsWith(' '+t+' '):pad(parts[i]).startsWith(' '+t+' ')));
      for(let i=1;i<parts.length-1;i+=2){
        const degreeChoice=degree&&parts[i]===','&&/^equivalent\b/i.test((parts[i+3]||'').trim());
        if(parts[i]===','&&!degreeChoice)continue;
        const a=at(i-1,'left'),b=at(i+1,'right');
        if(!a||!b||a===b||removed.has(a)||removed.has(b))continue;
        const options=[a,b];
        if(degree||/\b(?:one of|such as|either|including|e\.g\.)/i.test(parts.slice(0,i).join(''))||
            parts.slice(0,i).every((s,n)=>n%2?s===',':terms.some(k=>k.forms.includes(norm(s))))){
          for(let j=i-2;j>=1&&parts[j]===',';j-=2){
            const t=at(j-1,'left');
            if(!t||options.includes(t)||removed.has(t))break;
            options.unshift(t);
          }
        }
        let j=i+2;
        for(;j<parts.length-1&&parts[j]!==',';j+=2){
          const t=at(j+1,'right');
          if(!t||options.includes(t)||removed.has(t))break;
          options.push(t);
        }
        // If a second, equally strict clause already requires one option,
        // the alternative in this clause need not be required as well.
        const separate=options.filter(k=>k.freq>1);
        if(separate.length){
          if(separate.some(k=>k.weight>=Math.max(...options.map(o=>o.weight)))){
            for(const k of options)if(k.freq===1)removed.add(k);
          }
          continue;
        }
        options[0].alternatives=options.map(k=>({name:k.name,forms:k.forms}));
        for(const k of options.slice(1))removed.add(k);
      }
    }
    return items.filter(k=>!removed.has(k));
  }
  function evaluateRequirement(k,rows){
    const options=k.alternatives||[{name:k.name,forms:k.forms}];
    const degree=/\bdegree in\b/i.test(k.source);
    const choices=options.map(option=>{
      const subject=degree&&/^(?:Software development|Computer science)$/i.test(option.name);
      const teachingCourse=/^(?:BTEC|GCSE|NVQ)$/i.test(option.name)&&/\b(?:teach(?:ing)?|deliver(?:ing)?|marking|assessing)\b/i.test(k.source);
      const matches=rows.filter(l=>supported(l.n,option)&&
        (!teachingCourse||/\b(?:teach|taught|teaching|deliver|delivered|delivering|assess|assessed|assessing|marked|marking)\b/i.test(l.line)));
      const diploma=subject&&matches.find(l=>/\b(?:B\.?Sc|BEng|BA|M\.?Sc|MEng|MA|PhD|bachelor['’]?s?|master['’]?s?|degree)\b(?:\s+\w+){0,3}\s+(?:computer science|software (?:engineering|development))\b/i.test(l.line)&&
        !/\b(?:no|not|never|without|hoping|plans?|intend|pursuing|studying|towards|incomplete)\b/i.test(l.line));
      const qualification=/^(?:PGCE|QTS|AAT|ACCA|CIMA)$/.test(option.name)&&matches.find(l=>
        (l.n.trim()===norm(option.name)||/\b(?:qualified|completed|awarded|hold|obtained|gained)\b/i.test(l.line))&&
        !/\b(?:no|not|never|without|intending|pending|working towards)\b/i.test(l.line));
      const example=subject?diploma:qualification||matches.find(l=>l.measured)||matches.find(l=>l.evidence);
      const hit=example||(!subject&&matches[0]);
      return {option,hit,example,diploma:diploma||qualification,rank:example?2:hit?1:0};
    }).sort((a,b)=>b.rank-a.rank);
    const {option,hit,example,diploma}=choices[0];
    if(k.alternatives){
      k.choices=options.map(o=>o.name);
      k.name=hit?option.name:k.choices.join(' or ');
      k.forms=hit?option.forms:options.flatMap(o=>o.forms);
    }
    k.matched=!!hit;k.proof=example?.line||'';k.hit=hit?.line||'';
    k.credential=!!diploma;
  }
  function checks(cv){
    return [
      ['Contact details',/\b[\w.+-]+@[\w.-]+\.[a-z]{2,}\b/i.test(cv)||/(?:^|[^\d])\+?(?:\d[ ().-]{0,3}){9,14}\d(?!\d)/m.test(cv),'Put a current email address or phone number near your name as plain text.'],
      ['Experience or projects',/^\s*(?:(?:relevant|professional|key|work|career|employment|voluntary|industry|previous|selected|personal|academic|project|practical|technical|recent|software|related|volunteer|freelance)\s+){0,3}(?:experiences?|employment|history|projects?|volunteering|placements?|work record|career summary|work placements?)(?:\s*$|[:\s|–-])/im.test(cv),'Group your roles, placements or practical work under a clear “Experience” or “Projects” heading.'],
      ['Skills section',/^\s*(?:(?:my|core|technical|key|relevant|professional|it|additional|digital|hard|soft|transferable)\s+){0,3}(?:skills|technologies|tools|competenc(?:ies|es)|expertise|tech stack|technical proficiencies)(?:\s*$|[:\s|–-])/im.test(cv),'Add a short “Skills” section with relevant tools or methods you have actually used.'],
      ['Education or training',/^\s*(?:(?:academic|professional|further|additional|relevant|key|education and)\s+){0,2}(?:education|qualifications?|certifications?|courses?|training|academic background|certificates?|professional development)(?:\s*$|[:\s|–-])/im.test(cv),'Label any relevant study, courses or professional training with a standard heading.'],
      ['Dates',/\b(?:19[6-9]\d|20[0-3]\d)\b/.test(cv),'Add start and end years to each role and the completion year to qualifications.']
    ].map(([label,ok,tip])=>({label,ok,tip}));
  }
  const join = list => list.length<3?list.join(' and '):list.slice(0,-1).join(', ')+' and '+list.at(-1);
  const sentence = s => s.replace(/[.;:!?,]+$/,'')+'.';
  const asPerson = s => sentence(/^I\s/i.test(s)?s:('I '+s[0].toLowerCase()+s.slice(1)));
  function exampleHint(name){
    const patterns=[
      [/unit test|test automation|automated test|debug|quality assurance|integration test|QA|testing/i,'Name the fault you investigated, the check you ran and what the fix prevented.'],
      [/react|css|html|accessibility|responsive design|javascript|front.end|figma|user research|design system/i,'Describe a screen you worked on, the user problem and the change you made. If you tested it with users or on different devices, include the outcome.'],
      [/api|sql|python|java|git|docker|kubernetes|typescript|^C[+#]|php|^aws|deployment|software development|cloud|programming|linux|azure|node\.js/i,'Name the feature you delivered, your part in building it and a result such as faster processing or fewer errors. A relevant personal project can work too.'],
      [/data|report|analysis|excel|tableau|power bi|pivot table|visualisation|finance|spreadsheet|forecast/i,'Name the data source, the task you completed and the decision that someone made using your output.'],
      [/customer|complaint|cash|retail|guest|booking|order|hospitality|sales|stock|service/i,'Use one shift or customer request as an example. State what you handled, how you responded and how the situation ended.'],
      [/classroom|teach|lesson|safeguarding|education|send|mentoring|assessment|training|student|^BTEC|tutor/i,'Describe a need you identified, the change you made to a session or resource and how you checked its impact. Omit identifying details about learners.'],
      [/agile|scrum|collaboration|communication|project|stakeholder|teamwork|leadership|organisation|management/i,'Identify the people you worked with, your specific responsibility and how you helped the group meet a goal or deadline.'],
      [/marketing|seo|media|analytics|writing|campaign|brand|content/i,'Name the audience, the channel or piece of work you owned and what changed for that audience.'],
      [/clinical|patient|care|nursing|hospital|nhs/i,'Use an anonymised example of a need you recognised, the steps you took within your role and the outcome.']
    ];
    return patterns.find(([p])=>p.test(name))?.[1]||'Describe one occasion when you used this skill. Explain the task, what you did and who benefited.';
  }
  function scoreTerms(reqs,basics,covered=new Set()){
    let all=0,hits=0,proof=0;
    for(const k of reqs){
      all+=k.weight;
      if(k.matched||covered.has(k))hits+=k.weight;
      if(k.proof||covered.has(k))proof+=k.weight;
    }
    const points=[Math.round(hits/all*65),Math.round(proof/all*20),basics.filter(c=>c.ok).length*3];
    return {all,hits,proof,points,score:points.reduce((a,b)=>a+b,0)};
  }
  // These are questions for the applicant, never automatic CV edits. Each
  // prompt needs a related CV line as well as a gap in this particular job.
  function evidencePlan(text,report){
    const rows=cvLines(text);
    const pending=[...report.missing,...report.thin].filter(t=>!t.extra);
    const suggestions=[];
    const matchLine=rx=>rows.find(r=>rx.test(r.line)&&r.line.length<310&&!/@|https?:|[\[\]<>]|\b(?:no|not|never|without|lack|limited|unfamiliar|aspiring|learning|hoping|seeking|aiming|would like|want to|plan to|cannot|haven't|haven’t|unable)\b/i.test(r.line))?.line;
    function suggest(name,anchor,question,example){
      const term=pending.find(k=>k.name===name||k.choices?.includes(name));
      if(!term)return;
      const source=matchLine(anchor);
      if(!source||rows.some(r=>has(r.n,term)&&!supported(r.n,term)))return;
      const sentence=typeof example==='function'?example(source):example;
      if(!sentence||sentence.length>450||rows.some(r=>r.n===pad(sentence)))return;
      const evidence=cvLines(sentence),covers=[];
      for(const t of pending){
        const test={...t};
        evaluateRequirement(test,evidence);
        if(test.proof)covers.push(t);
      }
      if(!covers.includes(term))return;
      suggestions.push({name:term.name,question,source,sentence,covers});
    }
    // A course or a placement is a reason to ask, never proof of a tool.
    const computing=/\b(?:computer science|computing degree|software engineering|programming course)\b/i;
    if(!report.match.some(k=>/^(?:Java|JavaScript|Python)$/.test(k.name))){
      for(const name of ['Java','Python','JavaScript']){
        if(!pending.some(k=>k.name===name||k.choices?.includes(name))||!matchLine(computing))continue;
        suggest(name,computing,'Did you write and test code in '+name+' for a project? Edit the language and task to match what you actually built.',
          'Wrote and tested '+name+' code for a course project.');
        if(suggestions.length)break;
      }
    }
    suggest('Troubleshooting',/\b(?:IT department|service desk|help ?desk|IT support)\b/i,
      'Did you investigate technical faults during this work or placement?',
      'Used troubleshooting techniques to identify and investigate technical faults.');
    suggest('Git',/\b(?:pull requests?|branches|branching|github|gitlab)\b/i,
      'Did you use Git to manage branches and pull requests?',
      'Used Git for version control, creating branches and submitting pull requests.');
    suggest('Relational databases',/\b(?:SQL|MySQL|Postgres(?:ql)?|SQLite|RDBMS)\b/i,
      'Did you write SQL queries against a relational database?',
      'Wrote SQL queries to retrieve and filter records in relational databases.');
    suggest('SQL',/\b(?:SQL|MySQL|Postgres(?:ql)?|SQLite|RDBMS)\b/i,
      'Did you write SQL queries to filter records?',
      'Wrote SQL queries to retrieve and filter database records.');
    suggest('Object-oriented programming',/\b(?:Java|Python|Kotlin|C[+#]{1,2}|C sharp|classes and objects|OOP)\b/i,
      'Did you write your own classes and methods?',
      s=>'Applied object-oriented programming in '+(s.match(/\b(?:Java|Kotlin|Python|C\+\+|C#|C sharp)/i)?.[0]||'a project')+' by defining classes and methods.');
    suggest('REST APIs',/\b(?:API(?:s| endpoints?)?|RESTful|HTTP endpoints?)\b/i,
      'Were the endpoints you built part of a REST API?',
      'Developed REST APIs with HTTP endpoints to return application data.');
    suggest('Code reviews',/\b(?:pull requests?|merge requests?|peer reviews?|reviewed changes|reviewed code)\b/i,
      'Did you review someone else’s code and give feedback?',
      'Participated in code reviews by checking pull requests and giving feedback on proposed changes.');
    suggest('Automated testing',/\b(?:tests?|testing|debugging|JUnit|pytest|Jest)\b/i,
      'Did you write tests that ran automatically?',
      'Wrote automated tests to check expected behaviour and catch regressions.');
    suggest('Unit testing',/\b(?:tests?|testing|debugging|JUnit|pytest|Jest)\b/i,
      'Did you test individual functions in isolation?',
      'Wrote unit tests to check individual functions against expected results.');
    suggest('Documentation',/\b(?:briefs?|guides?|documentation|README|instructions|manuals?|technical writing)\b/i,
      'Did you write technical instructions that other people followed?',
      'Wrote technical documentation to guide others through a task and check their results.');
    suggest('Web applications',/\b(?:built|designed|developed|implemented|created)\b.*\b(?:website|web site|websites|web tool|web portal|web dashboard)\b/i,
      'Was this an interactive web application? Describe what users could do.',
      s=>s.replace(/\b(website|web site|websites|web tool|web portal|web dashboard)\b/i,t=>t.endsWith('s')?'web applications':'web application'));
    suggest('Maintenance',/\b(?:maintained|maintenance|updated|debugging|troubleshooting|bug fixes)\b/i,
      'Did you maintain existing software by fixing bugs?',
      'Carried out software maintenance and troubleshooting by reproducing bugs and testing fixes.');
    suggest('Agile',/\b(?:Agile|Scrum|sprints?|Kanban)\b/i,
      'Did you plan work in short iterations and review progress with a team?',
      'Worked in an Agile team to plan tasks and review progress at the end of each iteration.');
    suggest('Docker',/\b(?:Docker|containers?|containerised|containerized)\b/i,
      'Did you run applications in Docker containers?',
      'Used Docker containers to run applications in a consistent development environment.');
    suggest('CI/CD',/\b(?:CI\/CD|pipelines?|GitHub Actions|Jenkins|GitLab CI)\b/i,
      'Did you automate builds and tests with a pipeline?',
      'Configured CI/CD pipelines to build the application and run automated tests.');
    suggest('Data analysis',/\b(?:spreadsheets?|Excel|reports?|dashboards?)\b/i,
      'Did you compare data and report trends?',
      'Analysed data to identify trends and shared the findings in reports.');
    suggest('Excel',/\b(?:Excel|spreadsheets?|pivot tables?)\b/i,
      'Did you check and summarise spreadsheet data in Excel?',
      'Used Excel formulas to check records and summarise results.');
    suggest('Customer service',/\b(?:customers?|clients?|enquiries|complaints?)\b/i,
      'Did you handle customer enquiries and resolve problems?',
      'Provided customer service by answering enquiries and resolving problems.');
    suggest('Problem solving',/\b(?:bugs?|debugging|issues?|incidents?|complaints?|faults?)\b/i,
      'Did you investigate a problem, identify its cause and check the solution?',
      'Applied structured problem solving to identify the cause of an issue and verify the fix.');
    // Prompts are attached to related CV text, never to a target title.
    const tutor=/\b(?:lecturer|teach|teacher|taught|tutor|classroom|learners|students)\b/i;
    const kitchen=/\b(?:kitchen porter|prep chef|food prep(?:aration)?|commis chef|catering assistant|line cook)\b/i;
    const data=/\b(?:data analysis|data visualisation|datasets?|reports?|SQL|Excel|dashboard)\b/i;
    const web=/\b(?:web developer|website|web development|HTML|CSS|web pages?|CMS)\b/i;
    const planning=/\b(?:project briefs?|stakeholders?|requirements|planning|deadlines?|project management)\b/i;
    suggest('Further education',tutor,'Did you teach in a further education setting?',
      'Taught further education students through practical lessons and independent assignments.');
    suggest('Classroom management',tutor,'Did you set classroom routines and manage behaviour?',
      'Used classroom management routines to set expectations and keep lessons on track.');
    suggest('Assessment',tutor,'Did you assess work and give feedback against grading criteria?',
      'Assessed student work against published assessment criteria and gave feedback after marking.');
    suggest('Marking',tutor,'Did you mark assignments and give individual feedback?',
      'Completed assignment marking and gave students individual feedback on their progress.');
    suggest('Safeguarding',tutor,'Did you follow safeguarding procedures in your teaching role?',
      'Followed safeguarding procedures and kept student information confidential.');
    suggest('BTEC',/\b(?:teach|taught|lecturer|tutor)\b/i,'Did you teach BTEC units yourself?',
      'Taught BTEC units and prepared learners for assessed coursework.');
    suggest('Student support',tutor,'Did you provide individual support outside lessons?',
      'Provided individual student support through tutorials and progress reviews.');
    suggest('Communication',tutor,'Did you adapt explanations to different levels of understanding?',
      'Adapted my communication to explain complex topics to learners with different starting points.');
    suggest('Data quality',data,'Did you check datasets for errors or missing values?',
      'Checked data quality by identifying missing values and duplicate records before analysis.');
    suggest('Reporting',data,'Did you produce reports to explain findings to others?',
      'Produced reports that summarised trends and explained the findings to colleagues.');
    suggest('Dashboards',data,'Did you create a dashboard to help people compare results?',
      'Built dashboards to compare trends and highlight differences between groups.');
    suggest('Confidentiality',/\b(?:lecturer|teacher|sensitive|customer records|student records|personal data)\b/i,
      'Did you handle private records under confidentiality rules?',
      'Maintained confidentiality when working with personal records and sharing information with authorised colleagues.');
    suggest('Written communication',/\b(?:briefs?|reports?|writing content|write content|documentation|teaching)\b/i,
      'Did you use written briefs or instructions to explain a task?',
      'Used clear written communication to turn complex requirements into practical instructions.');
    suggest('Attention to detail',/\b(?:testing|checking|check|quality|proofreading|debugging|data analysis)\b/i,
      'Did you check outputs against the original requirements?',
      'Applied attention to detail by checking completed work against the original requirements and correcting discrepancies.');
    suggest('Process improvement',planning,'Did you change a process after noticing unnecessary steps?',
      'Contributed to process improvement by identifying repeated tasks and simplifying the workflow.');
    suggest('Prioritisation',planning,'Did you prioritise tasks in response to deadlines?',
      'Prioritised project tasks by deadline and agreed the order of delivery with colleagues.');
    suggest('User testing',/\b(?:testing|prototype|revision platform|website|application)\b/i,
      'Did you observe people using a feature and act on their feedback?',
      'Conducted user testing and used feedback to refine the design.');
    suggest('Accessibility',web,'Did you test pages for keyboard access and readable content?',
      'Tested web pages for accessibility using keyboard navigation and contrast checks.');
    suggest('Content management',web,'Did you use a content management system to update pages?',
      'Updated website pages through a content management system and checked the published content.');
    suggest('Troubleshooting',/\b(?:debugging|testing|bugs?|support tickets|troubleshoot\w*)\b/i,
      'Did you reproduce faults and verify the fix?',
      'Used troubleshooting techniques to reproduce faults, isolate the cause and verify the fix.');
    suggest('Food hygiene',kitchen,'Did you apply food hygiene rules and clean preparation surfaces?',
      'Followed food hygiene procedures during food preparation and completed cleaning checks between tasks.');
    suggest('Food safety',kitchen,'Did you follow food safety rules for storing or handling ingredients?',
      'Followed food safety procedures when storing ingredients and preparing food for service.');
    suggest('Stock control',kitchen,'Did you rotate stock and check dates on ingredients?',
      'Supported stock control by checking use-by dates and rotating ingredients before service.');
    suggest('Time management',kitchen,'Did you organise preparation work around service times?',
      'Applied time management skills to organise preparation tasks around kitchen service times.');
    // Recompute the combined score once, accounting for overlapping evidence
    // and rounding in the two points buckets.
    const gain=covered=>scoreTerms(report.reqs,report.basics,covered).score-report.score;
    const all=new Set();
    for(const s of suggestions)s.gain=gain(new Set(s.covers));
    const priority=s=>Math.max(...s.covers.map(t=>t.weight));
    const ranked=suggestions.sort((a,b)=>b.gain-a.gain||priority(b)-priority(a)||b.covers.length-a.covers.length);
    const steps=[];
    for(const s of ranked){
      if(s.covers.every(k=>all.has(k)))continue;
      for(const k of s.covers)all.add(k);
      steps.push(s);
    }
    return {steps,gain:gain(all)};
  }
  function analyse(cv,job){
    job=cleanAdvert(job);
    const ids=identify(job,cv),entries=jobLines(job,ids),rows=cvLines(cv);
    const reqs=groupChoices(requirements(entries,ids));
    if(!reqs.length)throw Error('Include the skills or duties from the job advert so there is something to compare.');
    for(const k of reqs)evaluateRequirement(k,rows);
    const basics=checks(cv);
    const {all,hits,proof,points,score}=scoreTerms(reqs,basics);
    const match=reqs.filter(k=>k.matched),missing=reqs.filter(k=>!k.matched),thin=match.filter(k=>!k.proof);
    const breakdown=[['Keyword match',points[0],65],['Supporting evidence',points[1],20],['CV structure',points[2],15]];
    const examples=rows.filter(l=>l.evidence).map(l=>{
      const relevant=match.filter(k=>supported(l.n,k));
      return {...l,relevant,rank:relevant.reduce((a,k)=>a+k.weight,0)+(l.measured?10:0)};
    }).filter(l=>l.relevant.length).sort((a,b)=>b.rank-a.rank);
    const action=[];
    for(const k of reqs){
      const gainMatch=k.matched?0:Math.round((hits+k.weight)/all*65)-points[0];
      const gainProof=k.proof?0:Math.round((proof+k.weight)/all*20)-points[1];
      k.gain=gainMatch+gainProof;
    }
    const seenLines=new Set();
    for(const k of missing){
      if(seenLines.has(k.source)||seenLines.size===3)continue;
      seenLines.add(k.source);
      const group=missing.filter(m=>m.source===k.source).slice(0,4);
      const labels=join(group.map(m=>m.name));
      const weight=group.reduce((sum,x)=>sum+x.weight,0);
      const potential=Math.round((hits+weight)/all*65)+Math.round((proof+weight)/all*20)-points[0]-points[1];
      const category=k.kind==='essential'?'Essential':k.kind==='optional'?'Desirable':'Keyword match';
      action.push({title:'Check your experience with '+labels,source:k.source,text:'If this applies to you, use the wording from the advert in a CV bullet. '+exampleHint(k.name),tag:category+(potential>0?' · Up to '+potential+(potential===1?' point':' points')+' with supporting evidence':'')});
    }
    if(thin.length)action.push({title:'Show where you used '+thin[0].name,text:'Your CV mentions '+join(thin.slice(0,3).map(t=>t.name))+'. Add a short bullet under the relevant job or project describing what you did, how you did it and what changed.',tag:'Supporting evidence',quote:thin[0].hit,source:thin[0].source});
    for (const c of basics.filter(c=>!c.ok))action.push({title:c.label,text:c.tip,tag:'CV structure · 3 points'});
    if(!action.length)action.push({title:'All scored checks passed',text:'Read the job advert side by side with your CV to check the seniority, scope and qualifications. A text match cannot establish those on its own.',tag:'Final review'});
    const tips=[];
    if(examples.length){
      const top=examples[0];
      tips.push({title:'Lead with your '+top.relevant[0].name+' example',text:'Move this bullet near the top of the relevant role. It addresses '+join(top.relevant.slice(0,4).map(k=>k.name))+' in the advert.'+(top.measured?' Keep the result visible.':' Add a specific outcome if you have one.'),quote:top.line,source:top.relevant[0].source});
    }
    if(ids.role && !includes(pad(cv),norm(ids.role)))tips.push({title:'Name the role in your profile',text:'If this is your target, put “'+ids.role+'” in your opening line. Keep the original titles in your work history.'+(match.length?' Follow it with one relevant example involving '+join(match.slice(0,2).map(k=>k.name))+'.':'')});
    const focus=thin[0]||missing[0];
    if(focus)tips.push({title:thin.length?'Connect '+focus.name+' to a result':'Decide how to address '+focus.name,text:thin.length?exampleHint(focus.name)+' Replace the brackets with accurate details.':'Check for equivalent experience described differently in your CV. If there is a gap, describe a related task or recent training without claiming this skill.',source:focus.source,quote:thin.length?'Used '+focus.name+' to [specific action], which [result for a user, client or colleague].':''});
    const unmeasured=examples.find(e=>!e.measured && e.line!==examples[0]?.line);
    if(unmeasured)tips.push({title:'Make the impact easy to see',text:'For this '+unmeasured.relevant[0].name+' example, add a truthful detail about scale, time saved or an improvement in quality. A clear before-and-after description also works.',quote:unmeasured.line});
    const years=job.match(/\b(?:at least |minimum (?:of )?)?\d{1,2}\+?\s*(?:years?|yrs?)['’]?\s+(?:of )?(?:\w+ ){0,3}experience\b/i)?.[0];
    if(years)tips.push({title:'Check the experience requirement',text:'The advert asks for “'+years+'”. Verify this against your dated roles. The score does not estimate your years of experience.'});
    if(match.length)tips.push({title:'Reorder your skills for this vacancy',text:'Put the strongest overlaps first. Keep supporting tools lower down and remove anything irrelevant to this role.',quote:match.slice(0,7).map(k=>k.name).join('  ·  ')});
    if(!tips.length)tips.push({title:'Start with a transferable example',text:'Choose a task with a similar goal and explain how you completed it. Include a specific outcome you can discuss at interview.',source:reqs[0].source});
    const band=score>=85?'Strong match':score>=70?'Good match':score>=50?'Partial match':'Limited match';
    return {ids,job,reqs,basics,score,band,match,missing,thin,breakdown,examples,action,tips,years};
  }
  function letter(report,ids=report.ids){
    const {role,company,name}=ids;
    const post=role?'the '+role+(/\b(?:role|position|post)$/i.test(role)?'':' position'):'the advertised role';
    const dest=company?' at '+company:'';
    const intro='I am writing to apply for '+post+dest+'.';
    const examples=report.examples.filter(x=>x.letter).slice(0,2);
    const matched=report.match.filter(x=>!x.extra);
    const interests=(matched.length?matched:report.reqs.filter(x=>!x.extra)).slice(0,2).map(t=>t.name);
    let opening=interests.length?' Your emphasis on '+join(interests)+' particularly interests me.':'';
    const already=new Set(examples.flatMap(x=>x.relevant));
    const more=matched.filter(x=>!already.has(x)&&!interests.includes(x.name)).slice(0,3).map(t=>t.name);
    const parts=['Dear Hiring Manager,',intro+opening];
    if(examples.length){
      parts.push(examples.map(x=>asPerson(x.line)).join(' '));
    }else{
      parts.push('[Describe one project or responsibility relevant to '+(interests.length?join(interests):'this vacancy')+'. Explain what you did and what changed as a result.]');
    }
    if(more.length){
      parts.push('My background also includes '+join(more)+'. I would welcome the opportunity to discuss how I could put that experience to work for '+(company||'your team')+'.');
    }else{
      parts.push('I would welcome the chance to discuss how my experience could contribute to the work of '+(company||'your team')+'.');
    }
    parts.push('Thank you for considering my application. I look forward to hearing from you.','Yours faithfully,\n'+(name||'[Your name]'));
    return parts.join('\n\n');
  }
  // Work on a separate draft. Never turn an absent requirement into a CV claim.
  const sectionTitles = new Map([
    'Profile','Professional profile','Professional summary','Summary','Personal statement','Career objective','Objective',
    'Professional experience','Work experience','Employment','Experience','Other employment','Previous experience',
    'Relevant experience','Volunteering','Volunteer experience','Technical skills','Key skills','Skills','Core competencies',
    'Technologies','Technical expertise','Skills and interests','Certifications','Certificates','Professional development',
    'Education','Training','Education and training','Qualifications','Education and qualifications','Education & qualifications',
    'Professional qualifications','Projects','Selected projects','Personal projects','Academic projects','University projects',
    'Achievements','Awards','Languages','Interests','References','Contact','Contact details','Additional information'
  ].map(label=>[label.toLowerCase(),label]).concat([
    ['personal profile','Profile'],['about me','Profile'],['work history','Work experience'],['employment history','Work experience'],
    ['career history','Work experience'],['skill set','Skills']
  ]));
  const sectionName = text=>sectionTitles.get(text.trim().replace(/:$/,'').toLowerCase())||'';
  const bulletPattern=/^([ \t]*)[•●▪‣◦►◆*–—-]\s+(?!(?:present|current|now|ongoing|(?:[a-z]{3,9}\.?\s+)?(?:19|20)\d{2})\s*$)(.+)$/iu;
  const skillHeading=/^(?:(?:technical|key|core|relevant|it|digital|professional|hard|software|programming|transferable) )?(?:skills|tools|technologies|competencies|expertise|tech stack|skill set)$/i;
  // Only paraphrase specific facts already stated by the applicant. A list
  // of tools on its own is never enough to claim a project or a result.
  // Identify a career objective separately from job history. Reuse applicant
  // statements only, keeping role titles in experience and education intact.
  function targetProfile(rows,report,jobTitle){
    const empty=new Map();
    if(!jobTitle)return empty;
    const index=rows.findIndex(s=>s.length<850&&
      /^(?:I am|I'm|I’m) an? [^.!?]{2,65} (?:looking|seeking|hoping) to (?:return to|move into|start a career in|transition into) [^.!?]{2,60}\./i.test(s));
    const intent=rows.findIndex((s,i)=>i<12&&/^(?:(?:I am |I’m |I'm )?(?:seeking|looking for) (?:an? )?)(?:junior|entry.level|trainee|graduate) (?:role|position)\.?$/i.test(s));
    const job='I am applying for the '+jobTitle+(/\b(?:role|position)$/i.test(jobTitle)?'.':' role.');
    if(index<0&&intent<0){
      const label=rows.findIndex(s=>/^(?:(?:professional |personal )?profile|professional summary|summary|personal statement|about me):?$/i.test(s.trim()));
      const first=rows.findIndex((s,i)=>i>label&&s.trim());
      if(label<0||first<0)return empty;
      const text=rows[first].trim();
      if(text.length<45||text.length>850||!/[.!?]$/.test(text)||/[@<>]|\b(?:applying|seeking|looking for|target role|aspiring to)\b/i.test(text)||bulletPattern.test(text))return empty;
      if(norm(text).includes(norm(jobTitle)))return empty;
      const body=text.replace(/^An? (?:(?:committed|hardworking|motivated|enthusiastic|dedicated|driven|ambitious)(?:,| and)? ){1,3}([\p{L} &-]{2,42} (?:student|graduate)),? with ([^.!?]{2,26}) of working in /iu,
        (_,course,duration)=>'I am '+(/^[aeiou]/i.test(course)?'an ':'a ')+course+' with '+duration+' of experience in ')
        .replace(/\bI have much experience with\b/g,'I have experience with')
        .replace(/\bMicrosoft office\b/g,'Microsoft Office');
      empty.set(first,job+' '+body);
      return empty;
    }
    if(intent>=0)empty.set(intent,job);
    if(index<0)return empty;
    const original=rows[index];
    const current=original.match(/^(?:I am|I'm|I’m) (an? [^.!?]{2,65}) (?:looking|seeking|hoping) to (?:return to|move into|start a career in|transition into) [^.!?]{2,60}\.\s*/i);
    if(!current)return empty;
    const body=original.slice(current[0].length).replace(/(?:^| )I am looking for (?:a junior|an entry.level|a graduate|a trainee) (?:role|position)(?: where I can (?:build on (?:that|my) experience|develop my skills)(?: and learn from [\w ]{1,38})?)?\.$/i,'').trim();
    const qualification=body.match(/^I (?:have|hold) (an? degree in [^.!?]{3,65}) and use ([^.!?]{2,85}) in my teaching\.\s*/i);
    const teaching=qualification?'I teach using '+qualification[2]+'.':'';
    const background=qualification?body.slice(qualification[0].length):body;
    const applicant='I am '+current[1]+(qualification?' with '+qualification[1]:'')+'.';
    const asks=rx=>report.reqs.some(k=>rx.test(k.name));
    const kitchen=asks(/food preparation|food hygiene|kitchen porter|prep chef/i);
    const headline=index>1&&rows[1]?.length<52&&/^(?:junior|graduate|trainee|entry.level) [\p{L}-]+(?: [\p{L}-]+){0,3}$/iu.test(rows[1])&&
      /^(?:contact|contact details)$/i.test(rows[2]?.trim());
    const cv=rows.join('\n');
    const hasPosition=rx=>rows.some((s,i)=>rx.test(s)&&rows.slice(Math.max(0,i-4),i+5).some(x=>/\b(?:19|20)\d{2}\b/.test(x)));
    // Only replace a broad project list when the original project details
    // are present elsewhere in the CV.
    const projectList=/^(?:At university, |During my degree, )?I (?:built|designed|developed|created) [^.!?]{10,250}\.$/i.test(background)&&
      /^(?:projects|university projects|selected projects)$/im.test(cv);
    const other=rows.filter((s,i)=>i!==index).join(' ');
    const repeated=projectList&&background.replace(/^(?:At university, |During my degree, )?I (?:built|designed|developed|created) /i,'')
      .split(/,\s*(?:and )?|\s+and /).every(t=>includes(pad(other),norm(t.replace(/^an? /i,'').replace(/\bapps\b/ig,'applications'))));
    let focus='';
    if(kitchen&&hasPosition(/^(?:kitchen porter and )?prep chef$/i)){
      focus=hasPosition(/^kitchen porter(?: and prep chef)?$/i)?
        'I worked as a prep chef and kitchen porter, with practical experience in food preparation.':
        'I worked as a prep chef, gaining practical experience in food preparation.';
    }else if(asks(/teaching|further education|PGCE/)&&/^PGCE$/im.test(cv)&&/\b(?:lecturer|teacher|tutor)\b/i.test(current[1])){
      const scale=cv.match(/^\s*(?:•\s*)?Teach ([^\n.!?]{2,55}?) to (up to \d+ (?:students|learners|pupils) (?:a|per) year)/im);
      focus='I hold a PGCE'+(scale?' and teach '+scale[1]+' to '+scale[2]:'')+'.';
    }else if(asks(/Data analysis|Data visualisation/)){
      const source=cv.match(/(?:Built|Created|Developed) (?:a |an )?(?:website|dashboard|tool) using ([^.!?\n]{1,55}?) data to compare ([^.!?\n]{3,110})\./i);
      if(source&&/website/i.test(source[0]))focus='I built a website for data analysis using '+source[1]+' data to compare '+source[2]+'.';
    }else if(asks(/Requirements gathering|Stakeholder management/)&&
        /\bwork(?:ed|ing)? with employers\b[^\n]{1,155}\bturn their requests into briefs/i.test(cv)){
      focus='I work with employers to turn their requests into project briefs for students.';
    }else if(asks(/web development/i)&&hasPosition(/^web developer assistant$/i)&&/\b(?:web|e-commerce|digital)\b/i.test(jobTitle)){
      focus='I have worked as a web developer assistant.';
    }
    const purpose=headline?'':job;
    const explainTools=qualification?'I use '+qualification[2]+' in my teaching.':'';
    const lead=focus&&repeated?(kitchen?[purpose,focus]:[purpose,focus,applicant,explainTools]):[purpose,applicant,background,explainTools];
    empty.set(index,lead.filter(Boolean).join(' '));
    if(headline&&norm(rows[1])!==norm(jobTitle)){
      empty.set(1,'Target role: '+jobTitle);
    }
    return empty;
  }
  function clarifyEvidence(rows,report){
    const edits=[],targets=report.reqs.filter(k=>!k.proof&&!k.extra);
    const wants=name=>targets.some(k=>k.name===name);
    const role=report.ids.role;
    const jobTitle=role&&/^[\p{L}][\p{L}\d .+#&/-]{2,54}$/u.test(role)&&wordCount(role)<=6&&
      !/^(?:we|you|an?|the|our|this|your|work|apply|looking|seeking)\b/i.test(role)?role:'';
    const profiles=targetProfile(rows,report,jobTitle);
    const relevant=s=>{const n=pad(s);return targets.some(k=>supported(n,k))};
    const persons='(?:clients?|customers?|employers?|colleagues?|teams?|partners?|a partner|engineers?|developers?|stakeholders?|designers?|suppliers?|teachers?|managers?|other departments|cross-functional teams)';
    const working=new RegExp('^(I )?(work|worked|working) (closely )?with ('+persons+')\\b','i');
    const topic=/^((?:I )?(?:teach|taught|deliver|delivered|lead|led|run|ran|organise|organised|manage|managed) [^.!?]{4,145})\.\s+(?:Topics|Subjects|Modules|Areas|Duties|Responsibilities) (include|included) ([^.!?]{4,180})\.?$/i;
    const out=rows.map((row,i)=>{
      // Repair date continuations in documents exported by the first release.
      if(/^\s*(?:[a-z]{3,9}\.?\s+)?(?:19|20)\d{2}\s*$/i.test(rows[i-1]||'')&&
        /^• (?:present|current|now|ongoing|(?:[a-z]{3,9}\.?\s+)?(?:19|20)\d{2})\s*$/i.test(row)){
        edits.push({before:row,after:row.replace(/^• /,'- '),label:'Restored a date range.'});
        return edits.at(-1).after;
      }
      if(profiles.has(i)){
        const after=profiles.get(i);
        if(after!==row)edits.push({before:row,after,label:'Targeted the profile to the advertised role.'});
        return after;
      }
      if(!targets.length||row.length>720||/[@<>]|https?:|(?:^|\s)(?:no|not|never|without|unfamiliar|lack|limited|aspiring|learning|hoping|seeking|aiming|wish|would like to|want to|plan to|have not|haven’t|haven't|unable to)\b/i.test(row))return row;
      const prefix=row.match(/^\s*(?:[•●▪‣◦►◆*–—-]\s+)?/u)[0];
      const original=row.slice(prefix.length);
      let line=original;
      if(wants('Data analysis')){
        line=line.replace(/^((?:Built|Developed|Created) (?:a |an )?(?:website|dashboard|tool)) using ([^.!?]{2,65}?) data to compare ([^.!?]{2,145})\.$/i,
          '$1 for data analysis, comparing $3 using $2 data.');
      }
      if(wants('Data visualisation')&&/\bvisuali[sz]ation\b/i.test(rows.join(' '))){
        line=line.replace(/used ([A-Za-z0-9 +.#-]{1,40}(?:libraries|charts|graphs)) to display (?:the )?data\.$/i,'used $1 for data visualisation.');
      }
      if(wants('Requirements gathering')||wants('Stakeholder management')){
        line=line.replace(/^Work with (employers|customers|clients) on (.{2,85})\. Turn their requests into briefs and smaller tasks (students|learners|colleagues|developers) can work through\.$/i,
          (_,people,project,group)=>'Collaborate with stakeholders including '+people+' on '+project+'. Break down requirements into project briefs and smaller tasks for '+group+'.');
        line=line.replace(/My role (?:includes|covers) deciding what it needs to do, writing (.{2,40}) and checking that it meets (.{2,40}) requirements\.$/i,
          'I define the requirements, write $1 and check that the work meets $2 requirements.');
      }
      if(wants('Teamwork')){
        line=line.replace(/^Working with a partner on /i,'Work alongside a partner on ');
      }
      if(wants('Troubleshooting')&&/\b(?:software|developer|code|programming|website|web development)\b/i.test(report.job)){
        line=line.replace(/^testing and debugging$/i,'Software testing and troubleshooting (debugging)');
      }
      if(wants('Communication')&&wants('Further education')){
        line=line.replace(/Turn their requests into briefs and smaller tasks (students|learners) can work through\./i,
          'Communicate their requests to $1 through project briefs and smaller tasks.');
      }
      if(wants('Problem solving')){
        line=line.replace(/(\bwith (?:employers|clients|customers|stakeholders)\b[^.!?]{1,135}\.) (?:Turn|Translate|Convert) (?:their |client |customer )?(?:requests|requirements) into (?:project )?briefs and smaller tasks (students|learners|colleagues|developers) can work through\./i,
          (_,first,people)=>first+' Break down requirements into project briefs and smaller tasks for '+people+'.');
      }
      if(wants('Collaboration')||wants('Documentation')||wants('Agile')){
        line=line.replace(/^Working with (a partner|a team|colleagues) on ([^.?!]{4,120})\. My role (?:covers|includes) deciding what it needs to do, writing ([^.!?,]{2,40}) and checking that it meets ([^.?!]{2,42}) requirements\.$/i,
          (_,who,project,content,field)=>'Collaborate with '+who+' on '+project+'. Define the requirements, write '+content+' and check the work meets '+field+' requirements.');
      }
      if(wants('Collaboration')||wants('Teamwork')){
        line=line.replace(/\b(?:I(?:'ve|’ve| have)? (?:taken|took) part in|I (?:participated in|worked on)) ((?:(?:several|many|multiple|large|small|university|college|academic|\d+) ){0,4}(?:group|team) projects?)\b/i,
          wants('Collaboration')?'I collaborated on $1':'I worked in a team on $1');
      }
      if(wants('Collaboration')){
        line=line.replace(working,(phrase,who,verb,closely,people)=>{
          const action={work:'collaborate',worked:'collaborated',working:prefix.trim()?'collaborate':'collaborating'}[verb.toLowerCase()];
          return (who||'')+(who||/^[a-z]/.test(verb)?action:action[0].toUpperCase()+action.slice(1))+' '+(closely||'')+'with '+people;
        });
      }
      // Keep the candidate's level of proficiency and avoid inferring a
      // specific product (e.g. Git) from a general workflow.
      if(wants('Version control')&&/^(?:branches|branching) and (?:pull|merge) requests$/i.test(line.trim())){
        line='Version control ('+line[0].toLowerCase()+line.slice(1).trim()+')';
      }
      if(wants('Web development')&&/\bweb and mobile development\b/i.test(line)){
        line=line.replace(/\b(web) and mobile development\b(?=, and )/i,'$1 development, mobile development')
          .replace(/\b(web) and mobile development\b/i,'$1 development and mobile development');
      }
      if(relevant(line)){
        line=line.replace(topic,(_,task,tense,topics)=>{
          const scale=task.match(/^(Teach|Taught) (.+?) to (up to \d+ (?:students|learners|pupils) (?:a|per) year),? in (classes|groups) of (.+)$/i);
          if(scale)return scale[1]+' '+scale[2]+', covering '+topics+'. '+(scale[1].toLowerCase()==='teach'?'I teach ':'I taught ')+scale[3]+' in '+scale[4]+' of '+scale[5]+'.';
          return task+', covering '+topics+'.';
        });
        // Put tools and the action in a single statement only where the
        // source explicitly links the tools to that task.
        line=line.replace(/^((?:Built|Designed|Developed|Created|Wrote|Maintained|Prepared|Delivered|Analysed|Produced|Managed|Implemented|Automated) [^.!?]{3,140})\.\s+(?:Tools|Technologies|Languages) (?:I )?used:\s*([^.!?]{2,120})\.?$/i,'$1 using $2.');
        line=line.replace(/\bI (have|hold) (an? [^.!?]{0,75}\bdegree\b[^.!?]{0,65}?) and use ([^.!?]{2,105}?) in my teaching\./i,
          (all,verb,degree,tools)=>relevant(tools)?'I '+verb+' '+degree+'. I teach using '+tools+'.':all);
        line=line.replace(/^((?:I )?(?:teach|taught|deliver|delivered|manage|managed|support|supported|train|trained) [^.!?]{3,130})\.\s+I use ([^.!?]{2,90}) (?:to do this|for this work)\.$/i,'$1 using $2.');
      }
      if(line===original)return row;
      const after=prefix+line;
      edits.push({before:row,after,label:jobTitle&&line.includes('applying for the '+jobTitle)?'Targeted the profile to the advertised role.':'Clarified an existing example.'});
      return after;
    });
    return {rows:out,edits};
  }
  function compareDraft(original,text){
    const next=analyse(text,original.job);
    const key=k=>k.choices?.join('|')||k.name;
    const gained=next.match.filter(k=>!original.match.some(m=>key(m)===key(k))).map(k=>k.name);
    const evidence=next.match.filter(k=>k.proof&&!original.match.some(m=>key(m)===key(k)&&m.proof)).map(k=>k.name);
    const structure=next.basics.filter((c,i)=>c.ok&&!original.basics[i].ok).map(c=>c.label);
    return {next,delta:next.score-original.score,gained,evidence,structure};
  }
  function exampleLocations(text){
    const locations=[];
    let section='',offset=0;
    for(const line of text.split('\n')){
      const value=line.trim(),heading=sectionName(value);
      offset+=line.length;
      if(heading)section=heading;
      else if(value&&!/@|https?:\/\//.test(value)&&
        (/experience|employment|projects|volunteering|achievement|placement/i.test(section)||
         (!section&&bulletPattern.test(value)))){
        if(!/^(?:[–—-] )?(?:(?:[A-Za-z]{3,9}\.?\s+)?(?:19|20)\d\d|present|current)$/i.test(value))
          locations.push({offset,label:(section||'CV')+' · '+lineClean(value).slice(0,86)});
      }
      offset++;
    }
    return locations;
  }
  function withExample(text,job,name,statement,offset,replace=''){
    const example=statement.replace(/^\s*[•●▪‣◦►◆*–—-]\s+/u,'').trim();
    if(!example||/[\n\r\[\]<>]/.test(example)||example.length>450)
      throw Error('Write one example in your own words, without placeholders.');
    if(!exampleLocations(text).some(p=>p.offset===offset))
      throw Error('Choose the role or project this example belongs to.');
    if(lines(text).some(line=>norm(line)===norm(example)))throw Error('This example is already in your CV.');
    const single=analyse(example,job),term=single.reqs.find(k=>k.name===name||k.choices?.includes(name)||k.choices?.join(' or ')===name);
    if(!term?.matched)throw Error('Name '+name+' in your example and only describe work you actually did.');
    if(!term.proof)throw Error('Describe what you did with '+name+' in at least five words. Start with an action such as “Built”, “Used” or “Managed”.');
    if(replace){
      const start=offset-replace.length;
      if(!replace||start<0||text.slice(start,offset)!==replace)throw Error('The source line changed. Review the draft again.');
      const next=text.slice(0,start)+example+text.slice(offset);
      if(next.length>120000)throw Error('Shorten your CV to 120,000 characters before editing this example.');
      return {text:next,start,end:start+example.length};
    }
    const added='\n• '+example;
    const next=text.slice(0,offset)+added+text.slice(offset);
    if(next.length>120000)throw Error('Shorten your CV to 120,000 characters before adding this example.');
    return {text:next,start:offset+1,end:offset+added.length};
  }
  function revise(cv,report){
    const source=cv.replace(/\r\n?/g,'\n').trim();
    const {rows:input,edits}=clarifyEvidence(source.split('\n'),report);
    const output=[],changes=[];
    const matches=report.match.filter(k=>!k.extra);
    const priority=s=>{
      const n=pad(s);
      return matches.reduce((total,k)=>total+(supported(n,k)?k.weight:0),0);
    };
    const examples=new Map(report.examples.map(e=>[e.line,e.rank]));
    let section='',skillsSorted=false,bulletsSorted=false,headingsChanged=false;
    // Each sort is stable and stays inside a single list, never across roles.
    function order(items,score){
      return items.map((text,i)=>({text,i,rank:score(text)}))
        .sort((a,b)=>b.rank-a.rank||a.i-b.i).map(x=>x.text);
    }
    function skillList(s){
      const inline=s.match(/^((?:(?:technical|key|core|professional|digital|it|programming|relevant) )?(?:skills|competencies|languages|tools|technologies|frameworks|databases|tech stack|programming languages|software|expertise)\s*:\s*)(.+)$/i);
      if(!inline&&!skillHeading.test(section))return s;
      const values=inline?inline[2]:s;
      if(!/[,|;·]/.test(values)||/[@:()[\]{}\n]|\b(?:no|not|some|limited|basic|familiar|learning|exposure|beginner|advanced|intermediate|expert|proficient|experience|including|and|but|or|with|using|years?)\b/i.test(values))return s;
      const pieces=values.split(/\s*([,;|·])\s*/);
      const list=pieces.filter((_,i)=>!(i%2)),separator=pieces[1];
      if(pieces.some((v,i)=>i%2&&v!==separator)||list.some(v=>!v||wordCount(v)>4||v.length>55||/\d[,.]\d|[.!?]$/.test(v)))return s;
      const sorted=order(list,priority);
      if(sorted.every((v,i)=>v===list[i]))return s;
      skillsSorted=true;
      return (inline?inline[1]:'')+sorted.join((separator===','||separator===';'?'':' ')+separator+' ');
    }
    for(let i=0;i<input.length;){
      const row=input[i].trimEnd();
      const heading=sectionName(row);
      if(heading){
        section=heading;
        if(heading!==row.trim())headingsChanged=true;
        output.push(heading);i++;continue;
      }
      const bullet=row.match(bulletPattern);
      if(!bullet){output.push(skillList(row));i++;continue}
      const list=[],indent=bullet[1];
      while(i<input.length){
        const next=input[i].trimEnd().match(bulletPattern);
        if(!next||next[1]!==indent)break;
        list.push(next[2]);i++;
      }
      const inSkills=skillHeading.test(section);
      const inHistory=/experience|employment|projects|volunteering|achievements/i.test(section);
      const cleanBoundary=i===input.length||!input[i].trim()||sectionName(input[i])||/^(?:\S.*\s)?(?:19|20)\d\d\b/.test(input[i]);
      const complete=list.every(t=>inSkills?wordCount(t)<=5||/^[\p{L} &/+-]{2,52}:\s+.+[.!?]$/u.test(t):wordCount(t)>=5&&activity.test(t)&&!/[,:;-]$/.test(t));
      if((inSkills||inHistory)&&!indent&&cleanBoundary&&complete&&list.length>1){
        const sorted=order(list,t=>inSkills?priority(t)+report.missing.reduce((n,k)=>n+(supported(pad(t),k)?k.weight:0),0):(examples.get(t)||0));
        if(sorted.some((t,j)=>t!==list[j])){
          if(inSkills)skillsSorted=true;else bulletsSorted=true;
          list.splice(0,list.length,...sorted);
        }
      }
      for(const item of list)output.push(indent+'• '+item);
    }
    // A skills summary can only repeat literal skills named in a concrete example.
    if(!report.basics[2].ok&&!input.some(line=>skillHeading.test(sectionName(line)||line.trim())||/^(?:skills|tools|technologies|competencies)\s*:/i.test(line.trim()))){
      const names=matches.filter(k=>{
        if(!k.proof||/\b(?:not|no|never|lack|without|unfamiliar|learning|limited)\b/i.test(k.proof))return false;
        const label=k.name.replace(/[.*+?^{}$()|[\]\\]/g,'\\$&');
        return new RegExp('(?:^|[^a-z0-9])'+label+'(?=$|[^a-z0-9])','i').test(k.proof);
      }).map(k=>k.name).slice(0,6);
      if(names.length>=2){
        const anchor=output.findIndex(line=>/^(?:work experience|professional experience|experience|projects|education|employment|relevant experience)$/i.test(line));
        const at=anchor>=0?anchor:output.length;
        output.splice(at,0,...(at&&output[at-1]?['']:[]),'Skills',names.join(', '),...(anchor>=0?['']:[]));
        changes.push('Added a skills section using terms from your examples.');
      }
    }
    if(skillsSorted)changes.push('Moved skills that match the advert to the front of their lists.');
    if(bulletsSorted)changes.push('Moved stronger examples up within the same role or project.');
    if(headingsChanged)changes.push('Standardised the section headings.');
    const text=output.join('\n').trim();
    const impact=compareDraft(report,text);
    if(impact.delta<0)return {text:source,changes:[],edits:[]};
    if(impact.gained.length)changes.unshift('Matched existing experience to the advert’s wording for '+join(impact.gained)+'.');
    if(edits.some(e=>e.label.startsWith('Targeted')))changes.unshift('Rewrote the profile for the '+report.ids.role+' role using your existing experience.');
    if(impact.evidence.length)changes.unshift('Made your examples of '+join(impact.evidence)+' easier to identify.');
    if(edits.some(e=>e.label.startsWith('Restored')))changes.push('Restored date ranges that had been formatted as bullets.');
    if(!changes.length&&edits.length)changes.push('Clarified the wording of existing examples.');
    if(!changes.length&&text!==source)changes.push('Tidied spacing and bullet points.');
    return {text,changes,edits};
  }
  return {analyse,letter,revise,compareDraft,cleanAdvert,exampleLocations,withExample,evidencePlan,exampleHint,sectionName,bulletPattern,sample,wordCount,identify};
})();
if(typeof module!=='undefined'&&module.exports)module.exports=CVEngine;
