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
async function searchPubMed(query, max = 60) {
  try {
    const s = await axios.get('https://eutils.ncbi.nlm.nih.gov/entrez/eutils/esearch.fcgi', {
      params: { db:'pubmed', term:query, retmax:max, sort:'pub date', retmode:'json' }, timeout:15000
    });
    const ids = s.data?.esearchresult?.idlist || [];
    if (!ids.length) return [];
    const f = await axios.get('https://eutils.ncbi.nlm.nih.gov/entrez/eutils/efetch.fcgi', {
      params: { db:'pubmed', id:ids.slice(0,40).join(','), retmode:'xml' }, timeout:20000
    });
    const parser = new xml2js.Parser({ explicitArray: false });
    const parsed = await parser.parseStringPromise(f.data);
    const arts = parsed?.PubmedArticleSet?.PubmedArticle;
    if (!arts) return [];
    const arr = Array.isArray(arts) ? arts : [arts];
    return arr.map(a => {
      const m = a?.MedlineCitation, art = m?.Article;
      const pmid = m?.PMID?._ || m?.PMID;
      const authors = (() => {
        const al = art?.AuthorList?.Author;
        if (!al) return [];
        return (Array.isArray(al)?al:[al]).slice(0,4).map(x=>`${x.LastName||''} ${x.ForeName||x.Initials||''}`.trim()).filter(Boolean);
      })();
      const ab = (() => {
        const t = art?.Abstract?.AbstractText;
        if (!t) return '';
        if (typeof t === 'string') return t;
        if (Array.isArray(t)) return t.map(x=>typeof x==='string'?x:x?._||'').join(' ');
        return t?._||'';
      })();
      const pd = art?.Journal?.JournalIssue?.PubDate;
      return {
        title: art?.ArticleTitle?._ || art?.ArticleTitle || 'Untitled',
        abstract: ab.slice(0,500), authors,
        year: String(pd?.Year || pd?.MedlineDate?.slice(0,4) || 'N/A'),
        platform: 'PubMed',
        url: `https://pubmed.ncbi.nlm.nih.gov/${pmid}/`
      };
    }).filter(p=>p.title && p.title!=='Untitled');
  } catch(e) { console.error('PubMed error:', e.message); return []; }
}

// ── OpenAlex ──
async function searchOpenAlex(query, max = 60) {
  try {
    const r = await axios.get('https://api.openalex.org/works', {
      params: { search:query, 'per-page':50, page:1, sort:'relevance_score:desc',
        filter:`from_publication_date:${new Date().getFullYear()-5}-01-01`,
        select:'id,title,abstract_inverted_index,authorships,publication_year,primary_location,open_access'
      },
      headers: { 'User-Agent': 'CuraLink/1.0' }, timeout:15000
    });
    return (r.data?.results||[]).slice(0,max).map(w => {
      let abstract = '';
      if (w.abstract_inverted_index) {
        const wp = [];
        for (const [word, positions] of Object.entries(w.abstract_inverted_index))
          for (const pos of positions) wp.push({ word, pos });
        abstract = wp.sort((a,b)=>a.pos-b.pos).map(x=>x.word).join(' ').slice(0,500);
      }
      const authors = (w.authorships||[]).slice(0,4).map(a=>a?.author?.display_name||'').filter(Boolean);
      const url = w.primary_location?.landing_page_url || w.open_access?.oa_url || `https://openalex.org/${w.id?.split('/').pop()}`;
      return { title:w.title||'Untitled', abstract, authors, year:String(w.publication_year||'N/A'), platform:'OpenAlex', url };
    }).filter(p=>p.title&&p.title!=='Untitled');
  } catch(e) { console.error('OpenAlex error:', e.message); return []; }
}

// ── ClinicalTrials ──
async function searchTrials(query, disease, max = 30) {
  try {
    const [r1, r2] = await Promise.allSettled([
      axios.get('https://clinicaltrials.gov/api/v2/studies', {
        params: { 'query.cond':disease||query, 'query.term':query, 'filter.overallStatus':'RECRUITING', pageSize:15, format:'json' }, timeout:15000
      }),
      axios.get('https://clinicaltrials.gov/api/v2/studies', {
        params: { 'query.cond':disease||query, 'query.term':query, 'filter.overallStatus':'COMPLETED', pageSize:15, format:'json' }, timeout:15000
      })
    ]);
    const s1 = r1.status==='fulfilled' ? r1.value.data?.studies||[] : [];
    const s2 = r2.status==='fulfilled' ? r2.value.data?.studies||[] : [];
    return [...s1,...s2].slice(0,max).map(s => {
      const p = s?.protocolSection, id = p?.identificationModule, st = p?.statusModule;
      const contacts = p?.contactsLocationsModule;
      const locs = contacts?.locations||[];
      const loc = locs.length ? [locs[0].city, locs[0].country].filter(Boolean).join(', ') : 'Multiple locations';
      const cc = contacts?.centralContacts||[];
      const contact = cc.length ? `${cc[0].name||''} ${cc[0].email?'| '+cc[0].email:''}`.trim() : 'See trial listing';
      const nctId = id?.nctId||'';
      return {
        title: id?.briefTitle||id?.officialTitle||'Untitled Trial',
        status: st?.overallStatus||'Unknown',
        phase: p?.designModule?.phases?.join(', ')||'N/A',
        location: loc, contact,
        url: `https://clinicaltrials.gov/study/${nctId}`, nctId
      };
    }).filter(t=>t.title&&t.title!=='Untitled Trial');
  } catch(e) { console.error('Trials error:', e.message); return []; }
}

// ── Rank ──
function rank(items, terms, isTrials=false) {
  return items.map(item => {
    let score = 0;
    const text = ((item.title||'')+(item.abstract||'')).toLowerCase();
    for (const t of terms) {
      const matches = (text.match(new RegExp(t.toLowerCase(),'g'))||[]).length;
      score += matches * (isTrials ? 2 : 1);
    }
    if (!isTrials && item.year) score += Math.max(0, 10-(new Date().getFullYear()-parseInt(item.year))*1.5);
    if (isTrials && item.status==='RECRUITING') score += 5;
    return { ...item, _score: score };
  }).sort((a,b)=>b._score-a._score);
}

// ── LLM ──
async function expandQuery(message, context) {
  try {
    const r = await groq.chat.completions.create({
      model: 'llama-3.3-70b-versatile',
      messages: [{ role:'user', content:`You are a medical query expert. Expand this query for PubMed search.
User message: "${message}"
Disease context: "${context.disease||''}"
Return ONLY JSON: {"expandedQuery":"...", "disease":"..."}` }],
      max_tokens: 150, temperature: 0.1
    });
    const text = r.choices[0]?.message?.content||'';
    const m = text.match(/\{[\s\S]*\}/);
    if (m) return JSON.parse(m[0]);
  } catch(e) { console.error('Query expand error:', e.message); }
  return { expandedQuery: `${context.disease||''} ${message}`.trim(), disease: context.disease||'' };
}

async function generateResponse({ message, context, publications, trials, history }) {
  const pubCtx = publications.slice(0,6).map((p,i)=>
    `[PUB-${i+1}] ${p.title}\nAuthors: ${p.authors?.join(', ')||'N/A'} | Year: ${p.year} | ${p.platform}\nAbstract: ${p.abstract||'N/A'}\nURL: ${p.url}`
  ).join('\n\n');
  const trialCtx = trials.slice(0,4).map((t,i)=>
    `[TRIAL-${i+1}] ${t.title}\nStatus: ${t.status} | Phase: ${t.phase} | Location: ${t.location}\nURL: ${t.url}`
  ).join('\n\n');

  const system = `You are CuraLink, an AI medical research assistant.
${context.name?`Patient: ${context.name}`:''}
${context.disease?`Condition: ${context.disease}`:''}

PUBLICATIONS:
${pubCtx||'None retrieved.'}

CLINICAL TRIALS:
${trialCtx||'None retrieved.'}

RULES: Only use provided research. Cite sources as [PUB-N] or [TRIAL-N]. Never hallucinate.

FORMAT your response with these exact sections:
## Condition Overview
## Research Insights  
## Clinical Trials
## Key Takeaway

End with: ⚠️ For research purposes only. Consult a healthcare professional.`;

  const r = await groq.chat.completions.create({
    model: 'llama-3.3-70b-versatile',
    messages: [
      { role:'system', content:system },
      ...(history||[]).slice(-6).map(m=>({ role:m.role, content:m.content })),
      { role:'user', content:message }
    ],
    max_tokens: 1200, temperature: 0.2
  });
  return r.choices[0]?.message?.content||'Unable to generate response.';
}

// ── In-memory session store (works without MongoDB) ──
const sessions = {};

// ── Routes ──
app.get('/api/health', (req, res) => res.json({ status:'CuraLink API is running', timestamp:new Date().toISOString() }));

app.post('/api/chat/new', (req, res) => {
  const sessionId = Math.random().toString(36).slice(2);
  sessions[sessionId] = { patientContext: req.body.patientContext||{}, messages:[] };
  res.json({ sessionId });
});

app.get('/api/chat/history/:sessionId', (req, res) => {
  const s = sessions[req.params.sessionId];
  res.json(s ? { messages:s.messages, patientContext:s.patientContext } : { messages:[], patientContext:{} });
});

app.post('/api/chat/message', async (req, res) => {
  try {
    const { message, sessionId, patientContext } = req.body;
    if (!message) return res.status(400).json({ error:'Message is required' });

    const sid = sessionId || Math.random().toString(36).slice(2);
    if (!sessions[sid]) sessions[sid] = { patientContext: patientContext||{}, messages:[] };
    const session = sessions[sid];
    if (patientContext) session.patientContext = { ...session.patientContext, ...patientContext };
    const context = session.patientContext;

    session.messages.push({ role:'user', content:message });

    console.log(`\n📨 Query: "${message}" | Disease: ${context.disease||'N/A'}`);

    // Step 1: Expand query
    const { expandedQuery, disease } = await expandQuery(message, context);
    if (disease && !context.disease) session.patientContext.disease = disease;
    const finalQuery = expandedQuery;
    console.log(`🔍 Expanded: "${finalQuery}"`);

    // Step 2: Parallel retrieval
    const [pm, oa, tr] = await Promise.allSettled([
      searchPubMed(finalQuery, 60),
      searchOpenAlex(finalQuery, 60),
      searchTrials(finalQuery, context.disease||disease, 30)
    ]);
    const pubmed = pm.status==='fulfilled' ? pm.value : [];
    const openalex = oa.status==='fulfilled' ? oa.value : [];
    const trials = tr.status==='fulfilled' ? tr.value : [];
    const allPubs = [...pubmed, ...openalex];
    console.log(`📊 Retrieved: ${pubmed.length} PubMed + ${openalex.length} OpenAlex + ${trials.length} trials`);

    // Step 3: Rank & deduplicate
    const terms = finalQuery.toLowerCase().split(/\s+/).filter(t=>t.length>2);
    const seen = new Set();
    const uniquePubs = allPubs.filter(p => {
      const key = p.title.toLowerCase().replace(/[^a-z0-9]/g,'').slice(0,50);
      if (seen.has(key)) return false; seen.add(key); return true;
    });
    const topPubs = rank(uniquePubs, terms).slice(0,8);
    const topTrials = rank(trials, terms, true).slice(0,6);
    console.log(`✅ Top: ${topPubs.length} pubs + ${topTrials.length} trials`);

    // Step 4: Generate response
    const aiResponse = await generateResponse({
      message, context, publications:topPubs, trials:topTrials, history:session.messages
    });

    const sources = [
      ...topPubs.map(p=>({ type:'publication', title:p.title, authors:p.authors, year:p.year, platform:p.platform, url:p.url, snippet:p.abstract?.slice(0,200) })),
      ...topTrials.map(t=>({ type:'trial', title:t.title, status:t.status, platform:'ClinicalTrials.gov', url:t.url, snippet:`Status: ${t.status} | Phase: ${t.phase} | ${t.location}` }))
    ];

    session.messages.push({ role:'assistant', content:aiResponse, sources });

    res.json({
      sessionId: sid, message:aiResponse, sources,
      retrievalStats: { totalPublicationsRetrieved:allPubs.length, totalTrialsRetrieved:trials.length },
      expandedQuery: finalQuery, patientContext: session.patientContext
    });

  } catch(e) {
    console.error('Chat error:', e.message);
    res.status(500).json({ error:'Internal server error', details:e.message });
  }
});

const PORT = process.env.PORT || 5000;
app.listen(PORT, '0.0.0.0', () => console.log(`🚀 CuraLink server running on port ${PORT}`));
