/**
 * Ranking & Filtering Pipeline
 * Implements: relevance scoring, recency weighting, deduplication
 */

const CURRENT_YEAR = new Date().getFullYear();

// Score a publication based on multiple factors
function scorePublication(pub, queryTerms) {
  let score = 0;

  const titleLower = (pub.title || '').toLowerCase();
  const abstractLower = (pub.abstract || '').toLowerCase();
  const combined = titleLower + ' ' + abstractLower;

  // Relevance: term frequency in title (weighted higher) and abstract
  for (const term of queryTerms) {
    const termLower = term.toLowerCase();
    const titleMatches = (titleLower.match(new RegExp(termLower, 'g')) || []).length;
    const abstractMatches = (abstractLower.match(new RegExp(termLower, 'g')) || []).length;
    score += titleMatches * 3;
    score += abstractMatches * 1;
  }

  // Recency: prefer newer publications (up to 10 bonus points)
  const year = parseInt(pub.year) || 0;
  if (year > 0) {
    const age = CURRENT_YEAR - year;
    score += Math.max(0, 10 - age * 1.5);
  }

  // Has abstract (quality signal)
  if (pub.abstract && pub.abstract.length > 100) score += 3;

  // Has authors (credibility signal)
  if (pub.authors && pub.authors.length > 0) score += 2;

  return score;
}

function scoreTrials(trial, queryTerms) {
  let score = 0;
  const titleLower = (trial.title || '').toLowerCase();

  for (const term of queryTerms) {
    const termLower = term.toLowerCase();
    const matches = (titleLower.match(new RegExp(termLower, 'g')) || []).length;
    score += matches * 3;
  }

  // Prefer recruiting (more actionable)
  if (trial.status === 'RECRUITING') score += 5;

  // Prefer trials with contact info
  if (trial.contact && trial.contact !== 'See trial listing') score += 2;

  return score;
}

// Extract meaningful query terms (skip stopwords)
function extractQueryTerms(query, disease = '', additionalQuery = '') {
  const stopwords = new Set(['the', 'a', 'an', 'and', 'or', 'for', 'of', 'in', 'on', 'at', 'to', 'with', 'is', 'are', 'was', 'were', 'be', 'been', 'being', 'have', 'has', 'had', 'do', 'does', 'did', 'will', 'would', 'could', 'should', 'may', 'might', 'can', 'about', 'what', 'how', 'latest', 'recent', 'new', 'best', 'top']);

  const allText = `${query} ${disease} ${additionalQuery}`.toLowerCase();
  const terms = allText.split(/\s+/)
    .filter(t => t.length > 2 && !stopwords.has(t))
    .filter(t => /^[a-z0-9-]+$/.test(t));

  return [...new Set(terms)];
}

// Deduplicate by title similarity
function deduplicateByTitle(items) {
  const seen = new Set();
  return items.filter(item => {
    const normalized = (item.title || '').toLowerCase()
      .replace(/[^a-z0-9]/g, '')
      .slice(0, 60);
    if (seen.has(normalized)) return false;
    seen.add(normalized);
    return true;
  });
}

function rankAndFilter({ publications, trials, query, disease, additionalQuery, topK = 8 }) {
  const queryTerms = extractQueryTerms(query, disease, additionalQuery);

  // Deduplicate first
  const uniquePubs = deduplicateByTitle(publications);
  const uniqueTrials = deduplicateByTitle(trials);

  // Score and sort publications
  const scoredPubs = uniquePubs.map(pub => ({
    ...pub,
    _score: scorePublication(pub, queryTerms)
  })).sort((a, b) => b._score - a._score);

  // Score and sort trials
  const scoredTrials = uniqueTrials.map(trial => ({
    ...trial,
    _score: scoreTrials(trial, queryTerms)
  })).sort((a, b) => b._score - a._score);

  return {
    publications: scoredPubs.slice(0, topK),
    trials: scoredTrials.slice(0, Math.min(topK, 6)),
    stats: {
      totalPublicationsRetrieved: publications.length,
      totalTrialsRetrieved: trials.length,
      queryTerms
    }
  };
}

module.exports = { rankAndFilter, extractQueryTerms };
