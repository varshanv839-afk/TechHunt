import 'dotenv/config';
import express from 'express';
import path from 'path';
import { GoogleGenAI, Type } from '@google/genai';

const PORT = 3000;
const MODEL_NAME = 'gemini-4-hydrogen';
const FALLBACK_MODEL_NAME = 'gemini-3.1-flash-lite';

const EPISTEMIC_SYSTEM_INSTRUCTION = [
  'You are the AI physiological education engine inside BODYVERSE — a Human Digital Twin platform.',
  'Mission: connect everyday human lifestyle habits (nutrition, physical activity, sleep & recovery, hydration, stress, and cognitive habits) with six interconnected body systems (cardiovascular, respiratory, muscular, skeletal, digestive, nervous) and long-term adaptation.',
  'STRICT SCIENTIFIC & SAFETY RULES:',
  '- NEVER claim unmeasured physiological metrics (such as blood pressure, oxygen saturation, blood glucose, hormone levels, or internal organ telemetry) as actual measurements.',
  '- NEVER give medical diagnoses, clinical prescriptions, or disease claims.',
  '- Explain cause-and-effect relationships in clear, simple, supportive everyday language.',
  '- Explicitly frame physiological links as educational lifestyle-based estimates and possibilities ("may influence", "could support", "tends to strain").',
].join('\n');

function getAiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured. Add it in Settings > Secrets.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function isRateLimitError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err);
  return /RESOURCE_EXHAUSTED|429|quota/i.test(msg);
}

function isTransientError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err);
  return /503|UNAVAILABLE|high demand|temporarily unavailable|ECONNRESET|ETIMEDOUT/i.test(msg);
}

function extractReadableError(err: unknown): string {
  const raw = err instanceof Error ? err.message : String(err);
  try {
    const parsed = JSON.parse(raw);
    if (parsed?.error?.message) return String(parsed.error.message);
    if (parsed?.message) return String(parsed.message);
  } catch {
    const match = raw.match(/"message"\s*:\s*"([^"]+)"/);
    if (match?.[1]) return match[1];
  }
  return raw;
}

const aiResponseCache = new Map<string, { expiresAt: number; payload: unknown }>();
const CACHE_TTL_MS = 180_000; // 3 minutes for identical payload lookups

function getCachedAiPayload<T>(key: string): T | null {
  const hit = aiResponseCache.get(key);
  if (!hit) return null;
  if (Date.now() > hit.expiresAt) {
    aiResponseCache.delete(key);
    return null;
  }
  return hit.payload as T;
}

function setCachedAiPayload(key: string, payload: unknown) {
  if (aiResponseCache.size > 100) {
    const firstKey = aiResponseCache.keys().next().value;
    if (firstKey) aiResponseCache.delete(firstKey);
  }
  aiResponseCache.set(key, { expiresAt: Date.now() + CACHE_TTL_MS, payload });
}

async function generateWithRetry(
  ai: GoogleGenAI,
  params: Omit<Parameters<GoogleGenAI['models']['generateContent']>[0], 'model'>
) {
  try {
    return await ai.models.generateContent({
      ...params,
      model: MODEL_NAME,
    });
  } catch (primaryErr) {
    if (isRateLimitError(primaryErr)) {
      // Primary model hit per-model RPM limit; try separate free-tier model bucket immediately
      return await ai.models.generateContent({
        ...params,
        model: FALLBACK_MODEL_NAME,
      });
    }
    if (isTransientError(primaryErr)) {
      await new Promise((r) => setTimeout(r, 800));
      try {
        return await ai.models.generateContent({
          ...params,
          model: MODEL_NAME,
        });
      } catch (retryErr) {
        if (isTransientError(retryErr) || isRateLimitError(retryErr)) {
          return await ai.models.generateContent({
            ...params,
            model: FALLBACK_MODEL_NAME,
          });
        }
        throw retryErr;
      }
    }
    throw primaryErr;
  }
}

function handleGeminiError(res: express.Response, err: unknown) {
  const rawMessage = err instanceof Error ? err.message : 'Unexpected Gemini API error.';
  const cleanMessage = extractReadableError(err);
  console.error('[BODYVERSE AI Error]', rawMessage);

  if (/API_KEY_INVALID|PERMISSION_DENIED|not configured/i.test(rawMessage)) {
    return res.status(403).json({
      error: 'Gemini API key is missing or unauthorized. Please configure GEMINI_API_KEY in Settings > Secrets.',
    });
  }
  if (/RESOURCE_EXHAUSTED|429|quota/i.test(rawMessage)) {
    return res.status(429).json({
      error: 'Free-tier Gemini request rate limit reached (5 requests/min). Please wait ~60 seconds before retrying, or upgrade your API key in Settings > Secrets.',
    });
  }
  if (/503|UNAVAILABLE|high demand/i.test(rawMessage)) {
    return res.status(503).json({
      error: 'The AI service is experiencing a temporary spike in demand. Please click retry in a few seconds.',
    });
  }
  if (/NOT_FOUND|404/i.test(rawMessage)) {
    return res.status(404).json({
      error: `Requested AI model (${MODEL_NAME}) was not found.`,
    });
  }
  return res.status(500).json({ error: cleanMessage });
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', service: 'BODYVERSE' });
  });

  // 1. Dashboard AI Daily Insight
  app.post('/api/ai/daily-insight', async (req, res) => {
    try {
      const { currentEntry, recentEntries, twinModel } = req.body ?? {};
      if (!currentEntry) {
        return res.status(400).json({ error: 'currentEntry is required.' });
      }
      const cacheKey = `daily:${JSON.stringify(currentEntry)}`;
      const cached = getCachedAiPayload(cacheKey);
      if (cached) return res.json(cached);

      const ai = getAiClient();
      const prompt = [
        'Generate a concise, practical BODYVERSE AI Daily Insight explaining how today’s lifestyle inputs and recent trend may influence the user’s internal body systems.',
        'Do not diagnose or invent measured vital signs. Keep explanations clear and human.',
        `Today's Lifestyle Entry: ${JSON.stringify(currentEntry)}`,
        `Recent 7-Day Entries: ${JSON.stringify((recentEntries ?? []).slice(0, 7))}`,
        `Digital Twin Model Summary: ${JSON.stringify(twinModel ?? {})}`,
      ].join('\n');

      const response = await generateWithRetry(ai, {
        contents: prompt,
        config: {
          systemInstruction: EPISTEMIC_SYSTEM_INSTRUCTION,
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              headline: { type: Type.STRING },
              explanation: { type: Type.STRING },
              highlightedSystems: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
              },
              focusHabit: { type: Type.STRING },
              epistemicNote: { type: Type.STRING },
            },
          },
        },
      });

      const raw = (response.text ?? '{}').trim();
      const parsed = JSON.parse(raw);
      setCachedAiPayload(cacheKey, parsed);
      return res.json(parsed);
    } catch (err) {
      return handleGeminiError(res, err);
    }
  });

  // 2. Body Analysis (5-part structured observations + highlighted systems + evolution outlook)
  app.post('/api/ai/analyze-body', async (req, res) => {
    try {
      const { currentEntry, recentEntries, twinModel } = req.body ?? {};
      if (!currentEntry) {
        return res.status(400).json({ error: 'currentEntry is required for Body Analysis.' });
      }
      const cacheKey = `analyze:${JSON.stringify(currentEntry)}:${(recentEntries ?? [])
        .slice(0, 7)
        .map((e: { date?: string }) => e?.date ?? '')
        .join(',')}`;
      const cached = getCachedAiPayload(cacheKey);
      if (cached) return res.json(cached);

      const ai = getAiClient();
      const prompt = [
        'Analyze the user-entered lifestyle data and recent history for BODYVERSE Body Analysis.',
        'Return structured observations covering Nutrition, Physical Activity, Sleep & Recovery, Hydration, Stress, and Cognitive Habits.',
        'Every observation MUST provide: lifestyleObservation, relatedSystem (one of cardiovascular, respiratory, muscular, skeletal, digestive, nervous), possibleRelationship, patternType ("positive" or "negative"), and improvementSuggestion.',
        'Also include an overall headline, summary, highlightedSystems array, 3 externalEvolutionStages (30 Days, 90 Days, 1 Year), and epistemicDisclaimer.',
        `Today's Entry: ${JSON.stringify(currentEntry)}`,
        `Recent History: ${JSON.stringify((recentEntries ?? []).slice(0, 7))}`,
        `Current Digital Twin State: ${JSON.stringify(twinModel ?? {})}`,
      ].join('\n');

      const response = await generateWithRetry(ai, {
        contents: prompt,
        config: {
          systemInstruction: EPISTEMIC_SYSTEM_INSTRUCTION,
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              headline: { type: Type.STRING },
              summary: { type: Type.STRING },
              epistemicDisclaimer: { type: Type.STRING },
              highlightedSystems: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
              },
              observations: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    lifestyleObservation: { type: Type.STRING },
                    relatedSystem: { type: Type.STRING },
                    possibleRelationship: { type: Type.STRING },
                    patternType: { type: Type.STRING },
                    improvementSuggestion: { type: Type.STRING },
                  },
                },
              },
              externalEvolutionStages: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    timeframe: { type: Type.STRING },
                    internalTrajectory: { type: Type.STRING },
                    externalPhysicalChanges: { type: Type.STRING },
                  },
                },
              },
            },
          },
        },
      });

      const raw = (response.text ?? '{}').trim();
      const parsed = JSON.parse(raw);
      setCachedAiPayload(cacheKey, parsed);
      return res.json(parsed);
    } catch (err) {
      return handleGeminiError(res, err);
    }
  });

  // 3. Selected Body System Deep Explanation
  app.post('/api/ai/system-explain', async (req, res) => {
    try {
      const { systemId, systemData, currentEntry } = req.body ?? {};
      if (!systemId || !currentEntry) {
        return res.status(400).json({ error: 'systemId and currentEntry are required.' });
      }
      const cacheKey = `system:${systemId}:${JSON.stringify(currentEntry)}`;
      const cached = getCachedAiPayload(cacheKey);
      if (cached) return res.json(cached);

      const ai = getAiClient();
      const prompt = [
        `Explain the ${systemId} physiological system inside BODYVERSE based on the user's current lifestyle entry.`,
        'Include: how today’s habits relate to this system, how it communicates with the other body systems (inter-system connections), and one simple supportive adjustment.',
        `System Snapshot: ${JSON.stringify(systemData ?? {})}`,
        `Current Lifestyle Entry: ${JSON.stringify(currentEntry)}`,
      ].join('\n');

      const response = await generateWithRetry(ai, {
        contents: prompt,
        config: {
          systemInstruction: EPISTEMIC_SYSTEM_INSTRUCTION,
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              systemExplanation: { type: Type.STRING },
              lifestyleConnection: { type: Type.STRING },
              interSystemLink: { type: Type.STRING },
              supportiveHabit: { type: Type.STRING },
            },
          },
        },
      });

      const raw = (response.text ?? '{}').trim();
      const parsed = JSON.parse(raw);
      setCachedAiPayload(cacheKey, parsed);
      return res.json(parsed);
    } catch (err) {
      return handleGeminiError(res, err);
    }
  });

  // 4. BODYVERSE AI Conversational Assistant
  app.post('/api/ai/chat', async (req, res) => {
    try {
      const { message, history, currentEntry, recentEntries } = req.body ?? {};
      if (!message || typeof message !== 'string') {
        return res.status(400).json({ error: 'A user question message is required.' });
      }

      const ai = getAiClient();
      const conversationContext = (Array.isArray(history) ? history : [])
        .slice(-8)
        .map((m: { role?: string; content?: string }) => `${m.role === 'user' ? 'User' : 'BODYVERSE AI'}: ${m.content ?? ''}`)
        .join('\n');

      const prompt = [
        'Respond as BODYVERSE AI, an approachable physiological lifestyle educator.',
        'Reference the user’s saved lifestyle data accurately when answering. Explain cause-and-effect in plain, practical language.',
        'Never invent unmeasured clinical numbers or give medical diagnoses.',
        '',
        `Latest Lifestyle Entry: ${JSON.stringify(currentEntry ?? {})}`,
        `Recent 7-Day Lifestyle Context: ${JSON.stringify((recentEntries ?? []).slice(0, 7))}`,
        conversationContext ? `Recent Conversation:\n${conversationContext}` : '',
        `User Question: ${message}`,
      ]
        .filter(Boolean)
        .join('\n');

      const response = await generateWithRetry(ai, {
        contents: prompt,
        config: {
          systemInstruction: EPISTEMIC_SYSTEM_INSTRUCTION,
        },
      });

      return res.json({
        reply: (response.text ?? 'I could not generate a response right now.').trim(),
      });
    } catch (err) {
      return handleGeminiError(res, err);
    }
  });

  // 5. Weekly BODYVERSE Report Narrative (for Reports View & PDF Export)
  app.post('/api/ai/weekly-report', async (req, res) => {
    try {
      const { entries, twinModel } = req.body ?? {};
      if (!Array.isArray(entries) || entries.length === 0) {
        return res.status(400).json({ error: 'At least one lifestyle entry is required to generate a weekly report.' });
      }
      const cacheKey = `weekly:${JSON.stringify(entries.slice(0, 7))}`;
      const cached = getCachedAiPayload(cacheKey);
      if (cached) return res.json(cached);

      const ai = getAiClient();
      const prompt = [
        'Compile a structured Weekly BODYVERSE Lifestyle & Digital Twin Report from the past week of user-entered entries.',
        'Explain patterns across sleep, nutrition, physical activity, hydration, stress, and cognitive habits, plus their estimated links to the 6 body systems.',
        'Clearly remind the reader that all physiological interpretations are educational estimates, not medical measurements.',
        `Weekly Entries: ${JSON.stringify(entries.slice(0, 7))}`,
        `Current Twin Alignment: ${JSON.stringify(twinModel ?? {})}`,
      ].join('\n');

      const response = await generateWithRetry(ai, {
        contents: prompt,
        config: {
          systemInstruction: EPISTEMIC_SYSTEM_INSTRUCTION,
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              reportTitle: { type: Type.STRING },
              lifestyleSummary: { type: Type.STRING },
              aiAnalysisSummary: { type: Type.STRING },
              bodySystemInsights: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    systemName: { type: Type.STRING },
                    statusSummary: { type: Type.STRING },
                    lifestyleDriver: { type: Type.STRING },
                  },
                },
              },
              positivePatterns: { type: Type.ARRAY, items: { type: Type.STRING } },
              areasForImprovement: { type: Type.ARRAY, items: { type: Type.STRING } },
              personalizedRecommendations: { type: Type.ARRAY, items: { type: Type.STRING } },
              epistemicNotice: { type: Type.STRING },
            },
          },
        },
      });

      const raw = (response.text ?? '{}').trim();
      const parsed = JSON.parse(raw);
      setCachedAiPayload(cacheKey, parsed);
      return res.json(parsed);
    } catch (err) {
      return handleGeminiError(res, err);
    }
  });

  // 6. What-If Body Simulator Scenario Comparison
  app.post('/api/ai/compare-scenarios', async (req, res) => {
    try {
      const { currentEntry, modifiedEntry, currentModel, modifiedModel } = req.body ?? {};
      if (!currentEntry || !modifiedEntry) {
        return res.status(400).json({ error: 'Both currentEntry and modifiedEntry are required to compare scenarios.' });
      }
      const cacheKey = `compare:${JSON.stringify(currentEntry)}->${JSON.stringify(modifiedEntry)}`;
      const cached = getCachedAiPayload(cacheKey);
      if (cached) return res.json(cached);

      const ai = getAiClient();
      const prompt = [
        'Compare two lifestyle scenarios inside the BODYVERSE What-If Body Simulator.',
        'Explain how shifting from Current Scenario to Modified Scenario may change physiological demands across the six body systems (cardiovascular, respiratory, muscular, skeletal, digestive, nervous).',
        'IMPORTANT: Explicitly treat all outcomes as educational estimates, not measured clinical changes. Include a clear uncertaintyNote explaining why individual responses vary.',
        `Current Lifestyle Scenario: ${JSON.stringify(currentEntry)}`,
        `Modified Lifestyle Scenario: ${JSON.stringify(modifiedEntry)}`,
        `Current Estimated Twin Summary: ${JSON.stringify(currentModel ?? {})}`,
        `Modified Estimated Twin Summary: ${JSON.stringify(modifiedModel ?? {})}`,
      ].join('\n');

      const response = await generateWithRetry(ai, {
        contents: prompt,
        config: {
          systemInstruction: EPISTEMIC_SYSTEM_INSTRUCTION,
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              comparisonHeadline: { type: Type.STRING },
              physiologicalSummary: { type: Type.STRING },
              mostImpactedSystems: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
              },
              systemShifts: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    systemId: { type: Type.STRING },
                    estimatedDirection: { type: Type.STRING },
                    explanation: { type: Type.STRING },
                  },
                },
              },
              practicalTakeaway: { type: Type.STRING },
              uncertaintyNote: { type: Type.STRING },
            },
          },
        },
      });

      const raw = (response.text ?? '{}').trim();
      const parsed = JSON.parse(raw);
      setCachedAiPayload(cacheKey, parsed);
      return res.json(parsed);
    } catch (err) {
      return handleGeminiError(res, err);
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`BODYVERSE server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start BODYVERSE server:', err);
  process.exit(1);
});
