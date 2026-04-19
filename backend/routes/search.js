const express = require('express');
const router = express.Router();
const { searchPubMed } = require('../services/pubmedService');
const { searchOpenAlex } = require('../services/openAlexService');
const { searchClinicalTrials } = require('../services/clinicalTrialsService');
const { rankAndFilter } = require('../services/rankingService');

// GET /api/search?query=...&disease=...&location=...
router.get('/', async (req, res) => {
  try {
    const { query, disease, location } = req.query;
    if (!query) return res.status(400).json({ error: 'Query is required' });

    const expandedQuery = disease ? `${disease} ${query}` : query;

    const [pubmedResults, openAlexResults, trialResults] = await Promise.allSettled([
      searchPubMed(expandedQuery, 60),
      searchOpenAlex(expandedQuery, 60),
      searchClinicalTrials(expandedQuery, disease, location, 30)
    ]);

    const pubmed = pubmedResults.status === 'fulfilled' ? pubmedResults.value : [];
    const openAlex = openAlexResults.status === 'fulfilled' ? openAlexResults.value : [];
    const trials = trialResults.status === 'fulfilled' ? trialResults.value : [];

    const { publications, trials: rankedTrials, stats } = rankAndFilter({
      publications: [...pubmed, ...openAlex],
      trials,
      query,
      disease,
      topK: 8
    });

    return res.json({ publications, trials: rankedTrials, stats });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

module.exports = router;
