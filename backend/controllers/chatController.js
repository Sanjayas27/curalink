const { v4: uuidv4 } = require('crypto');
const Conversation = require('../models/Conversation');
const { searchPubMed } = require('../services/pubmedService');
const { searchOpenAlex } = require('../services/openAlexService');
const { searchClinicalTrials } = require('../services/clinicalTrialsService');
const { rankAndFilter } = require('../services/rankingService');
const { expandQuery, generateResponse } = require('../services/llmService');

// POST /api/chat/message
async function sendMessage(req, res) {
  try {
    const { message, sessionId, patientContext } = req.body;

    if (!message) {
      return res.status(400).json({ error: 'Message is required' });
    }

    const sid = sessionId || uuidv4();

    // Load or create conversation
    let conversation = await Conversation.findOne({ sessionId: sid });
    if (!conversation) {
      conversation = new Conversation({
        sessionId: sid,
        patientContext: patientContext || {},
        messages: []
      });
    } else if (patientContext) {
      // Update context if provided
      conversation.patientContext = { ...conversation.patientContext.toObject?.() || conversation.patientContext, ...patientContext };
    }

    const context = conversation.patientContext;

    // Add user message to history
    conversation.messages.push({ role: 'user', content: message });

    // Step 1: Expand query using LLM
    console.log('🔍 Expanding query...');
    const { expandedQuery, disease: detectedDisease, intent } = await expandQuery(message, context);

    // Update disease if newly detected
    if (detectedDisease && !context.disease) {
      conversation.patientContext.disease = detectedDisease;
    }

    const finalDisease = context.disease || detectedDisease;
    const finalQuery = expandedQuery;

    console.log(`📡 Fetching data for: "${finalQuery}" | Disease: ${finalDisease}`);

    // Step 2: Parallel retrieval from all 3 sources
    const [pubmedResults, openAlexResults, trialResults] = await Promise.allSettled([
      searchPubMed(finalQuery, 80),
      searchOpenAlex(finalQuery, 80),
      searchClinicalTrials(finalQuery, finalDisease, context.location, 40)
    ]);

    const pubmed = pubmedResults.status === 'fulfilled' ? pubmedResults.value : [];
    const openAlex = openAlexResults.status === 'fulfilled' ? openAlexResults.value : [];
    const trials = trialResults.status === 'fulfilled' ? trialResults.value : [];

    const allPublications = [...pubmed, ...openAlex];

    console.log(`📊 Retrieved: ${pubmed.length} PubMed + ${openAlex.length} OpenAlex + ${trials.length} trials`);

    // Step 3: Rank and filter to top results
    const { publications: topPubs, trials: topTrials, stats } = rankAndFilter({
      publications: allPublications,
      trials,
      query: message,
      disease: finalDisease,
      additionalQuery: context.additionalQuery,
      topK: 8
    });

    console.log(`✅ Ranked to: ${topPubs.length} publications + ${topTrials.length} trials`);

    // Step 4: Generate LLM response
    const assistantResponse = await generateResponse({
      userMessage: message,
      patientContext: context,
      publications: topPubs,
      trials: topTrials,
      conversationHistory: conversation.messages.slice(-8)
    });

    // Build sources for frontend
    const sources = [
      ...topPubs.map(p => ({
        type: 'publication',
        title: p.title,
        authors: p.authors,
        year: p.year,
        platform: p.platform,
        url: p.url,
        snippet: p.abstract?.slice(0, 200)
      })),
      ...topTrials.map(t => ({
        type: 'trial',
        title: t.title,
        status: t.status,
        platform: 'ClinicalTrials.gov',
        url: t.url,
        snippet: `Status: ${t.status} | Phase: ${t.phase} | Location: ${t.location}`
      }))
    ];

    // Save assistant message
    conversation.messages.push({
      role: 'assistant',
      content: assistantResponse,
      sources
    });

    await conversation.save();

    return res.json({
      sessionId: sid,
      message: assistantResponse,
      sources,
      retrievalStats: stats,
      expandedQuery: finalQuery,
      patientContext: conversation.patientContext
    });

  } catch (err) {
    console.error('Chat error:', err);
    return res.status(500).json({ error: 'Internal server error', details: err.message });
  }
}

// GET /api/chat/history/:sessionId
async function getHistory(req, res) {
  try {
    const { sessionId } = req.params;
    const conversation = await Conversation.findOne({ sessionId });
    if (!conversation) {
      return res.json({ messages: [], patientContext: {} });
    }
    return res.json({
      messages: conversation.messages,
      patientContext: conversation.patientContext,
      sessionId
    });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
}

// POST /api/chat/new
async function newSession(req, res) {
  try {
    const { patientContext } = req.body;
    const sid = require('crypto').randomUUID();
    const conversation = new Conversation({
      sessionId: sid,
      patientContext: patientContext || {},
      messages: []
    });
    await conversation.save();
    return res.json({ sessionId: sid });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
}

module.exports = { sendMessage, getHistory, newSession };
