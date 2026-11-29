import { extractIncidentWithSdk } from './gemini.js';

export const CATEGORIES = ['food', 'water', 'medical', 'shelter', 'rescue', 'general'];
export const CATEGORY_ORDER = ['rescue', 'medical', 'water', 'food', 'shelter'];

const KEYWORDS = {
  rescue: {
    2: ['rescue', 'trapped', 'stuck', 'drowning', 'buried', 'landslide', 'fire brigade', 'fasa', 'fase', 'phase', 'फंसे', 'बाढ़'],
    1: ['flood', 'flooded', 'boat', 'collapsed', 'fire', 'canal', 'nikalna', 'inside'],
  },
  medical: {
    2: [
      'medical', 'medicine', 'hospital', 'injury', 'injured', 'sick', 'doctor', 'fever', 'bleeding',
      'ambulance', 'insulin', 'anti-venom', 'snake bite', 'not breathing',
      'behosh', 'patient', 'dengue', 'dawai', 'dawa', 'bimar', 'बीमार', 'दवा', 'अस्पताल',
    ],
    1: ['coughing', 'breathing', 'pregnant', 'accident', 'collapsed'],
  },
  water: {
    2: ['water', 'drinking', 'tanker', 'hand pump', 'pipeline', 'sewage', 'drought', 'pani', 'paani', 'पानी'],
    1: ['leak', 'pump'],
  },
  food: {
    2: [
      'food', 'hunger', 'hungry', 'ration', 'meal', 'meals', 'groceries', 'rice', 'dal', 'milk',
      'formula', 'eaten', 'khana', 'khaana', 'bhookhe', 'jevan', 'anna', 'खाना', 'राशन',
    ],
    1: ['kitchen', 'cooked'],
  },
  shelter: {
    2: ['shelter', 'homeless', 'roof', 'tent', 'tents', 'tarpaulin', 'blankets', 'blanket', 'बेघर', 'chhat'],
    1: ['house', 'houses', 'huts', 'ghar', 'घर', 'sleeping outside', 'damaged buildings', 'rehne'],
  },
};

const URGENT_WORDS = [
  'urgent', 'emergency', 'critical', 'immediately', 'asap', 'dying', 'bleeding', 'trapped',
  'not breathing', 'drowning', 'turant', 'jaldi', 'lavkar', 'तुरंत', 'जल्दी',
];
const MODERATE_WORDS = ['soon', 'moderate', 'today', 'needed'];
const MINOR_WORDS = ['minor', 'small', 'whenever', 'not urgent'];

const PEOPLE_PATTERN = /(\d{1,6})\s*(?:\+\s*)?(people|persons|person|families|family|households|kids|children|students|residents|villagers|workers|log|logon|lok|parivar|लोग|परिवार)\b/i;
const FAMILY_OF_PATTERN = /\bfamily of (\d{1,3})\b/i;
const FAMILY_WORDS = new Set(['families', 'family', 'households', 'parivar', 'परिवार']);
const PEOPLE_PER_FAMILY = 4;
const MAX_PEOPLE = 100000;

class CircuitBreaker {
  constructor(cooldownSeconds = 60) {
    this.cooldownMs = cooldownSeconds * 1000;
    this.openUntil = new Map();
  }

  isOpen(name) {
    return Date.now() < (this.openUntil.get(name) || 0);
  }

  trip(name) {
    this.openUntil.set(name, Date.now() + this.cooldownMs);
  }
}

const breakerCooldown = Number.parseFloat(process.env.AI_BREAKER_COOLDOWN_SECONDS || '60');
const breaker = new CircuitBreaker(Number.isFinite(breakerCooldown) ? breakerCooldown : 60);

function getTimeoutMs() {
  const sec = Number.parseFloat(process.env.AI_TIMEOUT_SECONDS || '6');
  return (Number.isFinite(sec) ? sec : 6) * 1000;
}

function escapeRegExp(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function isAscii(str) {
  return /^[\x00-\x7F]*$/.test(str);
}

function containsWord(text, word) {
  if (isAscii(word)) {
    return new RegExp(`\\b${escapeRegExp(word)}\\b`).test(text);
  }
  return text.includes(word);
}

export function parsePeople(text) {
  const sized = FAMILY_OF_PATTERN.exec(text);
  if (sized) {
    return [Math.max(1, Number.parseInt(sized[1], 10)), true];
  }
  const match = PEOPLE_PATTERN.exec(text);
  if (!match) {
    return [1, false];
  }
  let count = Number.parseInt(match[1], 10);
  if (FAMILY_WORDS.has(match[2].toLowerCase())) {
    count *= PEOPLE_PER_FAMILY;
  }
  return [Math.max(1, Math.min(MAX_PEOPLE, count)), true];
}

export function heuristicExtract(inputText) {
  const text = String(inputText || '').toLowerCase();
  const scores = {};
  for (const cat of CATEGORY_ORDER) {
    let total = 0;
    for (const [weightStr, words] of Object.entries(KEYWORDS[cat])) {
      const weight = Number(weightStr);
      for (const w of words) {
        if (containsWord(text, w)) total += weight;
      }
    }
    scores[cat] = total;
  }

  let best = CATEGORY_ORDER[0];
  for (const cat of CATEGORY_ORDER) {
    if (scores[cat] > scores[best]) {
      best = cat;
    }
  }
  const incidentType = scores[best] > 0 ? best : 'general';

  let severity = 5;
  if (URGENT_WORDS.some((w) => containsWord(text, w))) {
    severity = 9;
  } else if (MINOR_WORDS.some((w) => containsWord(text, w))) {
    severity = 3;
  } else if (MODERATE_WORDS.some((w) => containsWord(text, w))) {
    severity = 6;
  }

  const [peopleAffected, peopleKnown] = parsePeople(text);
  return {
    type: incidentType,
    severity,
    people_affected: peopleAffected,
    people_known: peopleKnown,
    description: inputText,
    source: 'heuristic',
  };
}

const PROMPT =
  'Extract structured community-need data from the message. Return only JSON with keys: ' +
  'type (one of food|water|medical|shelter|rescue|general), severity (integer 1-10), ' +
  'people_affected (integer, or null if the message does not say), description (short English summary). ' +
  'The message may be English, Hindi, Marathi or Hinglish.';

function normalizeLlm(parsed, inputText, source) {
  let incidentType = String(parsed?.type || 'general').toLowerCase().trim();
  if (!CATEGORIES.includes(incidentType)) incidentType = 'general';
  const rawSeverity = Number.parseInt(parsed?.severity ?? 5, 10);
  const severity = Math.max(1, Math.min(10, Number.isFinite(rawSeverity) ? rawSeverity : 5));
  const rawPeople = parsed?.people_affected;
  const known = typeof rawPeople === 'number' && Number.isFinite(rawPeople) && rawPeople > 0;
  const peopleAffected = known ? Math.max(1, Math.min(MAX_PEOPLE, Math.trunc(rawPeople))) : 1;
  const description = String(parsed?.description || inputText).slice(0, 2000);
  return {
    type: incidentType,
    severity,
    people_affected: peopleAffected,
    people_known: known,
    description,
    source,
  };
}

function stripFences(content) {
  return String(content || '').trim().replace(/```json/g, '').replace(/```/g, '').trim();
}

async function postJson(url, payload, headers, timeoutMs) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...headers },
      body: JSON.stringify(payload),
      signal: controller.signal,
    });
    if (!res.ok) {
      const err = new Error(`HTTP ${res.status}`);
      err.status = res.status;
      throw err;
    }
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
}

async function geminiExtract(inputText) {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || breaker.isOpen('gemini')) return null;
  try {
    const parsed = await extractIncidentWithSdk(inputText);
    if (!parsed) return null;
    return normalizeLlm(parsed, inputText, 'gemini');
  } catch (err) {
    if (err.name === 'AbortError' || err.status === 429 || (err.status && err.status >= 500)) {
      breaker.trip('gemini');
    }
    console.warn(`[SmartResource] Gemini extraction fallback: ${err.message}`);
    return null;
  }
}

async function openaiExtract(inputText) {
  const apiKey = process.env.AI_API_KEY;
  if (!apiKey || breaker.isOpen('openai')) return null;
  const apiBase = (process.env.AI_API_BASE_URL || 'https://api.openai.com/v1').replace(/\/+$/, '');
  const payload = {
    model: process.env.AI_MODEL || 'gpt-4o-mini',
    messages: [
      { role: 'system', content: PROMPT },
      { role: 'user', content: inputText },
    ],
    temperature: 0.1,
    response_format: { type: 'json_object' },
  };
  try {
    const body = await postJson(
      `${apiBase}/chat/completions`,
      payload,
      { Authorization: `Bearer ${apiKey}` },
      getTimeoutMs()
    );
    const content = body?.choices?.[0]?.message?.content;
    return normalizeLlm(JSON.parse(stripFences(content)), inputText, 'llm');
  } catch (err) {
    if (err.name === 'AbortError' || err.status === 429 || (err.status && err.status >= 500)) {
      breaker.trip('openai');
    }
    console.warn(`[SmartResource] OpenAI extraction fallback: ${err.message}`);
    return null;
  }
}

export async function extractIncidentData(inputText) {
  const started = performance.now();
  let result = null;
  const provider = (process.env.AI_PROVIDER || (process.env.GEMINI_API_KEY ? 'gemini' : '')).toLowerCase().trim();
  if (provider === 'gemini') {
    result = await geminiExtract(inputText);
  }
  if (!result) {
    result = await openaiExtract(inputText);
  }
  if (!result) {
    result = heuristicExtract(inputText);
  }
  result.extract_ms = Math.round((performance.now() - started) * 10) / 10;
  return result;
}
