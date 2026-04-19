const Groq = require('groq-sdk');

const groq = new Groq({ apiKey: process.env.GROQ_API_KEY });

// Expand user query intelligently before retrieval
async function expandQuery(userMessage, patientContext) {
  const { disease, additionalQuery, name, location } = patientContext || {};

  const prompt = `You are a medical research query expansion expert.

User message: "${userMessage}"
Patient context: ${JSON.stringify({ disease, additionalQuery, location })}

Generate an optimized search query combining the user message with patient context.
Return ONLY a JSON object with these fields:
{
  "expandedQuery": "the optimized search query string for PubMed/OpenAlex",
  "disease": "primary disease/condition identified",
  "intent": "what the user is looking for (treatment/trial/research/overview)"
}

Rules:
- expandedQuery should be 3-8 words, combining disease + specific topic
- If disease context exists, always include it
- Focus on medical/scientific terminology`;

  try {
    const completion = await groq.chat.completions.create({
      model: 'llama-3.3-70b-versatile',
      messages: [{ role: 'user', content: prompt }],
      max_tokens: 200,
      temperature: 0.1
    });

    const text = completion.choices[0]?.message?.content || '';
    const jsonMatch = text.match(/\{[\s\S]*\}/);
    if (jsonMatch) {
      return JSON.parse(jsonMatch[0]);
    }
  } catch (err) {
    console.error('Query expansion error:', err.message);
  }

  // Fallback
  const baseQuery = disease ? `${disease} ${userMessage}` : userMessage;
  return { expandedQuery: baseQuery, disease: disease || '', intent: 'research' };
}

// Generate structured medical research response
async function generateResponse({ userMessage, patientContext, publications, trials, conversationHistory }) {
  const { name, disease, location } = patientContext || {};

  // Build context from retrieved sources
  const pubContext = publications.slice(0, 6).map((p, i) =>
    `[PUB-${i+1}] Title: ${p.title}
Authors: ${p.authors?.join(', ') || 'N/A'}
Year: ${p.year} | Source: ${p.platform}
Abstract: ${p.abstract || 'No abstract available'}
URL: ${p.url}`
  ).join('\n\n');

  const trialContext = trials.slice(0, 4).map((t, i) =>
    `[TRIAL-${i+1}] Title: ${t.title}
Status: ${t.status} | Phase: ${t.phase}
Location: ${t.location}
Eligibility: ${t.eligibilityCriteria?.slice(0, 200) || 'N/A'}
Contact: ${t.contact}
URL: ${t.url}`
  ).join('\n\n');

  // Build conversation history for context
  const historyMessages = (conversationHistory || []).slice(-6).map(msg => ({
    role: msg.role,
    content: msg.content
  }));

  const systemPrompt = `You are CuraLink, an advanced AI medical research assistant. You help patients, caregivers, and researchers understand medical research clearly and accurately.

${name ? `Patient: ${name}` : ''}
${disease ? `Primary Condition: ${disease}` : ''}
${location ? `Location: ${location}` : ''}

RETRIEVED RESEARCH PUBLICATIONS:
${pubContext || 'No publications retrieved.'}

RETRIEVED CLINICAL TRIALS:
${trialContext || 'No clinical trials retrieved.'}

STRICT RULES:
1. Base ALL responses ONLY on the provided research above — never hallucinate
2. Always cite sources using [PUB-N] or [TRIAL-N] notation
3. Be specific and research-backed, never give generic health advice
4. If research doesn't support a claim, say so explicitly
5. Structure your response clearly

RESPONSE FORMAT (use exactly this structure):

## Condition Overview
[1-2 sentences about the condition/topic based on research]

## Research Insights
[3-5 specific insights from publications, each citing [PUB-N]]

## Clinical Trials
[Mention relevant trials if available, citing [TRIAL-N], or state none found]

## Key Takeaway
[1-2 sentences synthesizing the most important finding for this patient]

⚠️ Medical Disclaimer: This information is for research purposes only. Always consult a qualified healthcare professional before making medical decisions.`;

  try {
    const messages = [
      ...historyMessages,
      { role: 'user', content: userMessage }
    ];

    const completion = await groq.chat.completions.create({
      model: 'llama-3.3-70b-versatile',
      messages: [
        { role: 'system', content: systemPrompt },
        ...messages
      ],
      max_tokens: 1200,
      temperature: 0.2
    });

    return completion.choices[0]?.message?.content || 'Unable to generate response.';
  } catch (err) {
    console.error('LLM generation error:', err.message);
    throw err;
  }
}

module.exports = { expandQuery, generateResponse };
