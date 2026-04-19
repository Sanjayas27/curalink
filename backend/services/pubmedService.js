const axios = require('axios');
const xml2js = require('xml2js');

const PUBMED_BASE = 'https://eutils.ncbi.nlm.nih.gov/entrez/eutils';

async function searchPubMed(query, maxResults = 80) {
  try {
    // Step 1: Search for IDs
    const searchRes = await axios.get(`${PUBMED_BASE}/esearch.fcgi`, {
      params: {
        db: 'pubmed',
        term: query,
        retmax: maxResults,
        sort: 'pub date',
        retmode: 'json'
      },
      timeout: 15000
    });

    const ids = searchRes.data?.esearchresult?.idlist || [];
    if (ids.length === 0) return [];

    // Step 2: Fetch details for top IDs (batch)
    const fetchIds = ids.slice(0, 50).join(',');
    const fetchRes = await axios.get(`${PUBMED_BASE}/efetch.fcgi`, {
      params: {
        db: 'pubmed',
        id: fetchIds,
        retmode: 'xml'
      },
      timeout: 20000
    });

    // Parse XML
    const parser = new xml2js.Parser({ explicitArray: false });
    const parsed = await parser.parseStringPromise(fetchRes.data);
    const articles = parsed?.PubmedArticleSet?.PubmedArticle;
    if (!articles) return [];

    const articleArray = Array.isArray(articles) ? articles : [articles];

    return articleArray.map(article => {
      const medline = article?.MedlineCitation;
      const articleData = medline?.Article;
      const pmid = medline?.PMID?._ || medline?.PMID;

      // Extract authors
      const authorList = articleData?.AuthorList?.Author;
      let authors = [];
      if (authorList) {
        const arr = Array.isArray(authorList) ? authorList : [authorList];
        authors = arr.slice(0, 4).map(a => {
          const last = a.LastName || '';
          const fore = a.ForeName || a.Initials || '';
          return `${last} ${fore}`.trim();
        }).filter(Boolean);
      }

      // Extract abstract
      const abstractText = articleData?.Abstract?.AbstractText;
      let abstract = '';
      if (typeof abstractText === 'string') {
        abstract = abstractText;
      } else if (typeof abstractText === 'object') {
        if (Array.isArray(abstractText)) {
          abstract = abstractText.map(t => (typeof t === 'string' ? t : t?._ || '')).join(' ');
        } else {
          abstract = abstractText?._ || JSON.stringify(abstractText);
        }
      }

      // Extract year
      const pubDate = articleData?.Journal?.JournalIssue?.PubDate;
      const year = pubDate?.Year || pubDate?.MedlineDate?.slice(0, 4) || 'N/A';

      return {
        title: articleData?.ArticleTitle?._ || articleData?.ArticleTitle || 'Untitled',
        abstract: abstract.slice(0, 600),
        authors,
        year: String(year),
        platform: 'PubMed',
        url: `https://pubmed.ncbi.nlm.nih.gov/${pmid}/`,
        pmid: String(pmid)
      };
    }).filter(p => p.title && p.title !== 'Untitled');

  } catch (err) {
    console.error('PubMed error:', err.message);
    return [];
  }
}

module.exports = { searchPubMed };
