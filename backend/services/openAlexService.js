const axios = require('axios');

const OPENALEX_BASE = 'https://api.openalex.org/works';

async function searchOpenAlex(query, maxResults = 80) {
  try {
    const currentYear = new Date().getFullYear();
    const fromYear = currentYear - 6;

    // Fetch two pages for broader pool
    const requests = [
      axios.get(OPENALEX_BASE, {
        params: {
          search: query,
          'per-page': 50,
          page: 1,
          sort: 'relevance_score:desc',
          filter: `from_publication_date:${fromYear}-01-01`,
          select: 'id,title,abstract_inverted_index,authorships,publication_year,primary_location,open_access'
        },
        headers: { 'User-Agent': 'CuraLink/1.0 (medical-research-assistant)' },
        timeout: 15000
      }),
      axios.get(OPENALEX_BASE, {
        params: {
          search: query,
          'per-page': 30,
          page: 1,
          sort: 'publication_date:desc',
          filter: `from_publication_date:${fromYear}-01-01`,
          select: 'id,title,abstract_inverted_index,authorships,publication_year,primary_location,open_access'
        },
        headers: { 'User-Agent': 'CuraLink/1.0 (medical-research-assistant)' },
        timeout: 15000
      })
    ];

    const [relevanceRes, recentRes] = await Promise.allSettled(requests);

    const results1 = relevanceRes.status === 'fulfilled' ? relevanceRes.value.data?.results || [] : [];
    const results2 = recentRes.status === 'fulfilled' ? recentRes.value.data?.results || [] : [];

    // Merge and deduplicate
    const seen = new Set();
    const merged = [...results1, ...results2].filter(item => {
      if (seen.has(item.id)) return false;
      seen.add(item.id);
      return true;
    });

    return merged.slice(0, maxResults).map(work => {
      // Reconstruct abstract from inverted index
      let abstract = '';
      if (work.abstract_inverted_index) {
        const wordPositions = [];
        for (const [word, positions] of Object.entries(work.abstract_inverted_index)) {
          for (const pos of positions) {
            wordPositions.push({ word, pos });
          }
        }
        wordPositions.sort((a, b) => a.pos - b.pos);
        abstract = wordPositions.map(wp => wp.word).join(' ').slice(0, 600);
      }

      // Extract authors
      const authors = (work.authorships || [])
        .slice(0, 4)
        .map(a => a?.author?.display_name || '')
        .filter(Boolean);

      // Extract URL
      const url = work.primary_location?.landing_page_url ||
                  work.open_access?.oa_url ||
                  `https://openalex.org/${work.id?.replace('https://openalex.org/', '')}`;

      // Extract source name
      const sourceName = work.primary_location?.source?.display_name || 'OpenAlex';

      return {
        title: work.title || 'Untitled',
        abstract,
        authors,
        year: String(work.publication_year || 'N/A'),
        platform: 'OpenAlex',
        sourceName,
        url,
        openAlexId: work.id
      };
    }).filter(p => p.title && p.title !== 'Untitled');

  } catch (err) {
    console.error('OpenAlex error:', err.message);
    return [];
  }
}

module.exports = { searchOpenAlex };
