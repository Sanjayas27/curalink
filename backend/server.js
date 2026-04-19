require('dotenv').config();
const express = require('express');
const cors = require('cors');
const axios = require('axios');
const xml2js = require('xml2js');
const Groq = require('groq-sdk');

const app = express();
app.use(cors({ origin: '*' }));
app.use(express.json({ limit: '10mb' }));

const groq = new Groq({ apiKey: process.env.GROQ_API_KEY });

// ── PubMed ──
async function searchPubMed(query, max) {
  try {
    const s = await axios.get('https://eutils.ncbi.nlm.nih.gov/entrez/eutils/esearch.fcgi', {
      params: { db:'pubmed', term:query, retmax:max||80, sort:'pub date', retmode:'json' }, timeout:15000
    });
    const ids = s.data && s.data.esearchresult && s.data.esearchresult.idlist || [];
    if (!ids.length) return [];
    const f = await axios.get('https://eutils.ncbi.nlm.nih.gov/entrez/eutils/efetch.fcgi', {
      params: { db:'pubmed', id:ids.slice(0,50).join(','), retmode:'xml' }, timeout:20000
    });
    const parser = new xml2js.Parser({ explicitArray: false });
    const parsed = await parser.parseStringPromise(f.data);
    const arts = parsed && parsed.PubmedArticleSet && parsed.PubmedArticleSet.PubmedArticle;
    if (!arts) return [];
    const arr = Array.isArray(arts) ? arts : [arts];
    return arr.map(function(a) {
      const m = a && a.MedlineCitation, art = m && m.Article;
      const pmid = (m && m.PMID && m.PMID._) || (m && m.PMID);
      const authors = (function() {
        const al = art && art.AuthorList && art.AuthorList.Author;
        if (!al) return [];
        return (Array.isArray(al)?al:[al]).slice(0,4).map(function(x){ return (x.LastName||'')+' '+(x.ForeName||x.Initials||''); }).filter(Boolean);
      })();
      const ab = (function() {
        const t = art && art.Abstract && art.Abstract.AbstractText;
        if (!t) return '';
        if (typeof t === 'string') return t;
        if (Array.isArray(t)) return t.map(function(x){ return typeof x==='string'?x:(x&&x._||''); }).join(' ');
        return (t && t._) || '';
      })();
      const pd = art && art.Journal && art.Journal.JournalIssue && art.Journal.JournalIssue.PubDate;
      return {
        title: (art && art.ArticleTitle && art.ArticleTitle._) || (art && art.ArticleTitle) || 'Untitled',
        abstract: ab.slice(0,600), authors: authors,
        year: String((pd && pd.Year) || (pd && pd.MedlineDate && pd.MedlineDate.slice(0,4)) || 'N/A'),
        platform: 'PubMed',
        url: 'https://pubmed.ncbi.nlm.nih.gov/'+(pmid||'')+'/'
      };
    }).filter(function(p){ return p.title && p.title !== 'Untitled'; });
  } catch(e) { console.error('PubMed error:', e.message); return []; }
}

// ── OpenAlex ──
async function searchOpenAlex(query, max) {
  try {
    const yearFrom = (new Date().getFullYear()-5)+'-01-01';
    const requests = [
      axios.get('https://api.openalex.org/works', {
        params: { search:query, 'per-page':50, page:1, sort:'relevance_score:desc', filter:'from_publication_date:'+yearFrom, select:'id,title,abstract_inverted_index,authorships,publication_year,primary_location,open_access' },
        headers: { 'User-Agent': 'CuraLink/1.0' }, timeout:15000
      }),
      axios.get('https://api.openalex.org/works', {
        params: { search:query, 'per-page':30, page:1, sort:'publication_date:desc', filter:'from_publication_date:'+yearFrom, select:'id,title,abstract_inverted_index,authorships,publication_year,primary_location,open_access' },
        headers: { 'User-Agent': 'CuraLink/1.0' }, timeout:15000
      })
    ];
    const results = await Promise.allSettled(requests);
    const r1 = results[0].status==='fulfilled' ? results[0].value.data && results[0].value.data.results || [] : [];
    const r2 = results[1].status==='fulfilled' ? results[1].value.data && results[1].value.data.results || [] : [];
    const seen = {};
    const merged = r1.concat(r2).filter(function(w) {
      if (!w || !w.id || seen[w.id]) return false;
      seen[w.id] = true;
      return true;
    });
    return merged.slice(0, max||80).map(function(w) {
      var abstract = '';
      if (w.abstract_inverted_index) {
        var wp = [];
        for (var word in w.abstract_inverted_index) {
          var positions = w.abstract_inverted_index[word];
          for (var i=0;i<positions.length;i++) wp.push({ word:word, pos:positions[i] });
        }
        abstract = wp.sort(function(a,b){return a.pos-b.pos;}).map(function(x){return x.word;}).join(' ').slice(0,600);
      }
      var authors = (w.authorships||[]).slice(0,4).map(function(a){ return a && a.author && a.author.display_name || ''; }).filter(Boolean);
      var url = (w.primary_location && w.primary_location.landing_page_url) || (w.open_access && w.open_access.oa_url) || 'https://openalex.org/'+((w.id||'').split('/').pop());
      return { title:w.title||'Untitled', abstract:abstract, authors:authors, year:String(w.publication_year||'N/A'), platform:'OpenAlex', url:url };
    }).filter(function(p){ return p.title && p.title !== 'Untitled'; });
  } catch(e) { console.error('OpenAlex error:', e.message); return []; }
}

// ── ClinicalTrials ──
async function searchTrials(query, disease, location, max) {
  try {
    var cond = disease || query;
    var params1 = { 'query.cond':cond, 'query.term':query, 'filter.overallStatus':'RECRUITING', pageSize:20, format:'json' };
    var params2 = { 'query.cond':cond, 'query.term':query, 'filter.overallStatus':'COMPLETED', pageSize:15, format:'json' };
    if (location) { params1['query.locn'] = location; }
    var requests = await Promise.allSettled([
      axios.get('https://clinicaltrials.gov/api/v2/studies', { params:params1, timeout:15000 }),
      axios.get('https://clinicaltrials.gov/api/v2/studies', { params:params2, timeout:15000 })
    ]);
    var s1 = requests[0].status==='fulfilled' ? requests[0].value.data && requests[0].value.data.studies || [] : [];
    var s2 = requests[1].status==='fulfilled' ? requests[1].value.data && requests[1].value.data.studies || [] : [];
    var all = s1.concat(s2).slice(0, max||40);
    return all.map(function(s) {
      var p = s && s.protocolSection;
      var id = p && p.identificationModule;
      var st = p && p.statusModule;
      var contacts = p && p.contactsLocationsModule;
      var elig = p && p.eligibilityModule;
      var locs = contacts && contacts.locations || [];
      var locStr = locs.length ? [locs[0].city, locs[0].state, locs[0].country].filter(Boolean).join(', ') : 'Multiple locations';
      var cc = contacts && contacts.centralContacts || [];
      var contact = cc.length ? (cc[0].name||'')+' '+(cc[0].phone?'| '+cc[0].phone:'')+' '+(cc[0].email?'| '+cc[0].email:'') : 'See trial listing';
      var nctId = id && id.nctId || '';
      var design = p && p.designModule;
      return {
        title: (id && id.briefTitle) || (id && id.officialTitle) || 'Untitled Trial',
        status: (st && st.overallStatus) || 'Unknown',
        phase: (design && design.phases && design.phases.join(', ')) || 'N/A',
        eligibilityCriteria: (elig && elig.eligibilityCriteria && elig.eligibilityCriteria.slice(0,300)) || 'Not specified',
        location: locStr, contact: contact.trim(),
        url: 'https://clinicaltrials.gov/study/'+nctId, nctId: nctId,
        enrollment: (design && design.enrollmentInfo && design.enrollmentInfo.count) || 'N/A'
      };
    }).filter(function(t){ return t.title && t.title !== 'Untitled Trial'; });
  } catch(e) { console.error('Trials error:', e.message); return []; }
}

// ── Advanced TF-IDF Semantic Ranking ──
function computeTFIDF(documents, query) {
  var queryTerms = query.toLowerCase().split(/\s+/).filter(function(t){ return t.length > 2; });
  var N = documents.length;
  var df = {};
  documents.forEach(function(doc) {
    var text = ((doc.title||'')+(doc.abstract||'')).toLowerCase();
    var seen = {};
    queryTerms.forEach(function(term) {
      if (!seen[term] && text.indexOf(term) !== -1) { df[term] = (df[term]||0)+1; seen[term]=true; }
    });
  });
  return documents.map(function(doc) {
    var text = ((doc.title||'')*3+' '+(doc.abstract||'')).toLowerCase();
    var titleText = (doc.title||'').toLowerCase();
    var score = 0;
    queryTerms.forEach(function(term) {
      var tfTitle = (titleText.split(term).length-1)*3;
      var tfBody = (text.split(term).length-1);
      var tf = tfTitle + tfBody;
      var idf = df[term] ? Math.log(N/(df[term]+1))+1 : 0;
      score += tf * idf;
    });
    var year = parseInt(doc.year) || 0;
    var recency = year > 0 ? Math.max(0, 10-(new Date().getFullYear()-year)*1.5) : 0;
    var hasAbstract = doc.abstract && doc.abstract.length > 100 ? 3 : 0;
    var hasAuthors = doc.authors && doc.authors.length > 0 ? 2 : 0;
    return Object.assign({}, doc, { _score: score + recency + hasAbstract + hasAuthors });
  }).sort(function(a,b){ return b._score-a._score; });
}

function rankTrials(trials, query) {
  var queryTerms = query.toLowerCase().split(/\s+/).filter(function(t){ return t.length > 2; });
  return trials.map(function(t) {
    var text = ((t.title||'')+(t.eligibilityCriteria||'')).toLowerCase();
    var score = 0;
    queryTerms.forEach(function(term) { score += (text.split(term).length-1)*2; });
    if (t.status === 'RECRUITING') score += 8;
    if (t.status === 'ACTIVE_NOT_RECRUITING') score += 4;
    if (t.phase && t.phase.indexOf('PHASE3') !== -1) score += 3;
    if (t.phase && t.phase.indexOf('PHASE2') !== -1) score += 2;
    if (t.contact && t.contact !== 'See trial listing') score += 2;
    return Object.assign({}, t, { _score: score });
  }).sort(function(a,b){ return b._score-a._score; });
}

// ── Query Expansion ──
async function expandQuery(message, context) {
  try {
    var prompt = 'You are a medical research query expert. Generate an optimized PubMed search query.\n'+
      'User message: "'+message+'"\n'+
      'Disease context: "'+(context.disease||'')+'", Location: "'+(context.location||'')+'", Focus: "'+(context.additionalQuery||'')+'".\n'+
      'Return ONLY plain keywords (3-7 words, NO special chars, NO operators, NO quotes).\n'+
      'Return ONLY JSON: {"expandedQuery":"keyword1 keyword2 keyword3","disease":"primary disease name"}';
    var r = await groq.chat.completions.create({
      model: 'llama-3.3-70b-versatile',
      messages: [{ role:'user', content:prompt }],
      max_tokens: 120, temperature: 0.1
    });
    var text = r.choices[0] && r.choices[0].message && r.choices[0].message.content || '';
    var match = text.match(/\{[\s\S]*\}/);
    if (match) {
      var parsed = JSON.parse(match[0]);
      parsed.expandedQuery = parsed.expandedQuery.replace(/[^a-zA-Z0-9\s]/g,'').trim();
      return parsed;
    }
  } catch(e) { console.error('Expand error:', e.message); }
  return { expandedQuery: ((context.disease||'')+' '+message).trim().replace(/[^a-zA-Z0-9\s]/g,''), disease: context.disease||'' };
}

// ── LLM Response Generation ──
async function generateResponse(opts) {
  var message = opts.message, context = opts.context, publications = opts.publications, trials = opts.trials, history = opts.history;
  var pubCtx = publications.slice(0,6).map(function(p,i){
    return '[PUB-'+(i+1)+'] Title: '+p.title+'\nAuthors: '+(p.authors&&p.authors.join(', ')||'N/A')+' | Year: '+p.year+' | Source: '+p.platform+'\nAbstract: '+(p.abstract||'No abstract')+'\nURL: '+p.url;
  }).join('\n\n');
  var trialCtx = trials.slice(0,4).map(function(t,i){
    return '[TRIAL-'+(i+1)+'] Title: '+t.title+'\nStatus: '+t.status+' | Phase: '+t.phase+'\nEligibility: '+t.eligibilityCriteria+'\nLocation: '+t.location+' | Contact: '+t.contact+'\nURL: '+t.url;
  }).join('\n\n');

  var system = 'You are CuraLink, an advanced AI medical research assistant helping patients and researchers understand the latest medical research.\n'+
    (context.name?'Patient Name: '+context.name+'\n':'')+(context.disease?'Primary Condition: '+context.disease+'\n':'')+(context.location?'Location: '+context.location+'\n':'')+
    '\nRETRIEVED RESEARCH PUBLICATIONS:\n'+(pubCtx||'No publications retrieved.')+
    '\n\nRETRIEVED CLINICAL TRIALS:\n'+(trialCtx||'No clinical trials retrieved.')+
    '\n\nSTRICT RULES:\n1. Base ALL responses ONLY on provided research — never hallucinate\n2. Cite sources as [PUB-N] or [TRIAL-N] for every claim\n3. Be specific and research-backed, never generic\n4. If research does not support a claim, explicitly state this\n5. Personalize based on patient context\n\nRESPONSE FORMAT:\n## Condition Overview\n[2-3 sentences about condition based on research]\n\n## Research Insights\n[4-6 specific insights from publications, each citing [PUB-N]]\n\n## Clinical Trials\n[Relevant trials with [TRIAL-N] citations, or state none found]\n\n## Key Takeaway\n[2-3 sentences synthesizing most important finding]\n\n⚠️ Medical Disclaimer: For research purposes only. Always consult a qualified healthcare professional.';

  var messages = [{ role:'system', content:system }];
  if (history && history.length) {
    var hist = history.slice(-8);
    for (var i=0;i<hist.length;i++) messages.push({ role:hist[i].role, content:hist[i].content });
  }
  messages.push({ role:'user', content:message });

  var r = await groq.chat.completions.create({
    model: 'llama-3.3-70b-versatile',
    messages: messages,
    max_tokens: 1400, temperature: 0.2
  });
  return r.choices[0] && r.choices[0].message && r.choices[0].message.content || 'Unable to generate response.';
}

// ── In-memory sessions ──
var sessions = {};

// ── Routes ──
app.get('/api/health', function(req, res) {
  res.json({ status:'CuraLink API is running', timestamp:new Date().toISOString(), llm:'Llama 3.3 70B', sources:['PubMed','OpenAlex','ClinicalTrials.gov'] });
});

app.post('/api/chat/new', function(req, res) {
  var sessionId = Math.random().toString(36).slice(2)+Date.now().toString(36);
  sessions[sessionId] = { patientContext: req.body.patientContext||{}, messages:[] };
  res.json({ sessionId: sessionId });
});

app.get('/api/chat/history/:sessionId', function(req, res) {
  var s = sessions[req.params.sessionId];
  res.json(s ? { messages:s.messages, patientContext:s.patientContext } : { messages:[], patientContext:{} });
});

app.post('/api/chat/message', async function(req, res) {
  try {
    var message = req.body.message, sessionId = req.body.sessionId, patientContext = req.body.patientContext;
    if (!message) return res.status(400).json({ error:'Message is required' });
    var sid = sessionId || Math.random().toString(36).slice(2);
    if (!sessions[sid]) sessions[sid] = { patientContext: patientContext||{}, messages:[] };
    var session = sessions[sid];
    if (patientContext) session.patientContext = Object.assign({}, session.patientContext, patientContext);
    var context = session.patientContext;
    session.messages.push({ role:'user', content:message });
    console.log('\n📨 Query: "'+message+'" | Disease: '+(context.disease||'N/A')+' | Location: '+(context.location||'N/A'));

    var expanded = await expandQuery(message, context);
    var finalQuery = expanded.expandedQuery || message;
    var disease = expanded.disease || context.disease || '';
    if (disease && !context.disease) session.patientContext.disease = disease;
    console.log('🔍 Expanded: "'+finalQuery+'"');

    var results = await Promise.allSettled([
      searchPubMed(finalQuery, 80),
      searchOpenAlex(finalQuery, 80),
      searchTrials(finalQuery, disease, context.location, 40)
    ]);
    var pubmed = results[0].status==='fulfilled' ? results[0].value : [];
    var openalex = results[1].status==='fulfilled' ? results[1].value : [];
    var trials = results[2].status==='fulfilled' ? results[2].value : [];
    var allPubs = pubmed.concat(openalex);
    console.log('📊 Retrieved: '+pubmed.length+' PubMed + '+openalex.length+' OpenAlex + '+trials.length+' trials');

    var seenTitles = {};
    var uniquePubs = allPubs.filter(function(p) {
      var key = p.title.toLowerCase().replace(/[^a-z0-9]/g,'').slice(0,60);
      if (seenTitles[key]) return false;
      seenTitles[key] = true;
      return true;
    });

    var topPubs = computeTFIDF(uniquePubs, finalQuery+' '+disease).slice(0,8);
    var topTrials = rankTrials(trials, finalQuery+' '+disease).slice(0,6);
    console.log('✅ Ranked: '+topPubs.length+' pubs + '+topTrials.length+' trials');

    var aiResponse = await generateResponse({ message:message, context:context, publications:topPubs, trials:topTrials, history:session.messages });

    var sources = topPubs.map(function(p){
      return { type:'publication', title:p.title, authors:p.authors, year:p.year, platform:p.platform, url:p.url, snippet:p.abstract&&p.abstract.slice(0,250) };
    }).concat(topTrials.map(function(t){
      return { type:'trial', title:t.title, status:t.status, phase:t.phase, platform:'ClinicalTrials.gov', url:t.url, snippet:'Status: '+t.status+' | Phase: '+t.phase+' | '+t.location, location:t.location, contact:t.contact, eligibility:t.eligibilityCriteria };
    }));

    session.messages.push({ role:'assistant', content:aiResponse, sources:sources });

    res.json({
      sessionId: sid, message:aiResponse, sources:sources,
      retrievalStats: { totalPublicationsRetrieved:allPubs.length, totalTrialsRetrieved:trials.length, uniqueAfterDedup:uniquePubs.length },
      expandedQuery: finalQuery, patientContext: session.patientContext
    });
  } catch(e) {
    console.error('Chat error:', e.message);
    res.status(500).json({ error:'Internal server error', details:e.message });
  }
});

app.get('/api/search', async function(req, res) {
  try {
    var query = req.query.query, disease = req.query.disease, location = req.query.location;
    if (!query) return res.status(400).json({ error:'Query required' });
    var expandedQuery = disease ? disease+' '+query : query;
    var results = await Promise.allSettled([
      searchPubMed(expandedQuery, 60),
      searchOpenAlex(expandedQuery, 60),
      searchTrials(expandedQuery, disease, location, 30)
    ]);
    var pubs = (results[0].status==='fulfilled'?results[0].value:[]).concat(results[1].status==='fulfilled'?results[1].value:[]);
    var trials = results[2].status==='fulfilled' ? results[2].value : [];
    var top = computeTFIDF(pubs, expandedQuery).slice(0,8);
    var topTrials = rankTrials(trials, expandedQuery).slice(0,6);
    res.json({ publications:top, trials:topTrials, stats:{ totalRetrieved:pubs.length } });
  } catch(e) { res.status(500).json({ error:e.message }); }
});

var PORT = process.env.PORT || 5000;
app.listen(PORT, '0.0.0.0', function() {
  console.log('🚀 CuraLink server running on port '+PORT);
  console.log('🤖 LLM: Llama 3.3 70B (Groq)');
  console.log('📚 Sources: PubMed + OpenAlex + ClinicalTrials.gov');
  console.log('🧠 Ranking: TF-IDF semantic scoring');
});
