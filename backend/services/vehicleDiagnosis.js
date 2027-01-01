/**
 * Vehicle diagnosis service.
 *
 * Sends an uploaded photo or engine recording to a vision/audio model and
 * returns what it reports.
 *
 * Design rule: this service never invents a result. If no model is
 * configured, or the call fails, it returns `available: false` with a reason.
 * Callers surface that to the user rather than showing a made-up diagnosis —
 * a confident wrong answer about a vehicle on a roadside is worse than no
 * answer.
 */

const fs = require('fs').promises;
const path = require('path');

const GEMINI_ENDPOINT = 'https://generativelanguage.googleapis.com/v1beta/models';
const MODEL = process.env.DIAGNOSIS_MODEL || 'gemini-flash-latest';

const IMAGE_ISSUES = ['flat_tire', 'smoke', 'damage', 'leak', 'normal'];
const ENGINE_STATUSES = ['normal', 'misfire', 'battery_issue', 'unknown'];

const MIME_TYPES = {
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.gif': 'image/gif',
  '.webp': 'image/webp',
  '.mp3': 'audio/mpeg',
  '.wav': 'audio/wav',
  '.m4a': 'audio/mp4',
};

const IMAGE_PROMPT = `You are inspecting a photo of a vehicle for a roadside assistance service.

Report only what is visible in this photo. Do not guess.

Respond with JSON only, in this exact shape:
{
  "issues": ["flat_tire" | "smoke" | "damage" | "leak" | "normal"],
  "confidence": <integer 0-100>,
  "rationale": "<one sentence naming what in the image led to this>"
}

Rules:
- Use "normal" alone when you see no problem.
- List only issues you can actually see. An empty or unclear photo gets
  ["normal"] with a low confidence and a rationale saying so.
- "confidence" is how sure you are, not how severe the problem is.`;

const AUDIO_PROMPT = `You are listening to a recording of a vehicle engine for a roadside assistance service.

Report only what you can hear. Do not guess.

Respond with JSON only, in this exact shape:
{
  "engineStatus": "normal" | "misfire" | "battery_issue" | "unknown",
  "confidence": <integer 0-100>,
  "rationale": "<one sentence naming what in the audio led to this>"
}

Rules:
- Use "unknown" when the recording is too short, too noisy, or does not
  contain an engine.
- "confidence" is how sure you are, not how severe the problem is.`;

function isConfigured() {
  return Boolean(process.env.GEMINI_API_KEY);
}

function unavailable(reason) {
  return { available: false, reason };
}

function mimeTypeFor(filename) {
  return MIME_TYPES[path.extname(filename).toLowerCase()] || null;
}

function clampConfidence(value) {
  const number = Number(value);
  if (!Number.isFinite(number)) return 0;
  return Math.max(0, Math.min(100, Math.round(number)));
}

/**
 * Pull the JSON object out of a model response, which may be wrapped in a
 * markdown code fence.
 */
function parseModelJson(text) {
  if (!text) return null;
  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/);
  const candidate = fenced ? fenced[1] : text;
  const start = candidate.indexOf('{');
  const end = candidate.lastIndexOf('}');
  if (start === -1 || end === -1 || end <= start) return null;
  try {
    return JSON.parse(candidate.slice(start, end + 1));
  } catch (error) {
    return null;
  }
}

async function callModel(prompt, filePath, mimeType) {
  const bytes = await fs.readFile(filePath);

  const response = await fetch(
    `${GEMINI_ENDPOINT}/${MODEL}:generateContent?key=${process.env.GEMINI_API_KEY}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [
          {
            parts: [
              { text: prompt },
              { inline_data: { mime_type: mimeType, data: bytes.toString('base64') } },
            ],
          },
        ],
        generationConfig: { temperature: 0, responseMimeType: 'application/json' },
      }),
    }
  );

  if (!response.ok) {
    const body = await response.text();
    throw new Error(`Model returned ${response.status}: ${body.slice(0, 200)}`);
  }

  const payload = await response.json();
  const text = payload?.candidates?.[0]?.content?.parts?.[0]?.text;
  const parsed = parseModelJson(text);
  if (!parsed) {
    throw new Error('Could not parse a JSON result from the model response');
  }
  return parsed;
}

/**
 * Analyse a photo of a vehicle.
 *
 * @param {string} filePath Absolute path to the uploaded image
 * @returns {Promise<Object>} `{available: true, detected, issues, confidence, rationale, model}`
 *   or `{available: false, reason}`
 */
async function analyzeImage(filePath) {
  if (!isConfigured()) {
    return unavailable('Image diagnosis is not configured: set GEMINI_API_KEY to enable it.');
  }

  const mimeType = mimeTypeFor(filePath);
  if (!mimeType || !mimeType.startsWith('image/')) {
    return unavailable('Unsupported image format.');
  }

  try {
    const result = await callModel(IMAGE_PROMPT, filePath, mimeType);
    const issues = (Array.isArray(result.issues) ? result.issues : [])
      .filter((issue) => IMAGE_ISSUES.includes(issue));

    if (issues.length === 0) issues.push('normal');

    return {
      available: true,
      detected: issues.some((issue) => issue !== 'normal'),
      issues,
      confidence: clampConfidence(result.confidence),
      rationale: typeof result.rationale === 'string' ? result.rationale : '',
      model: MODEL,
    };
  } catch (error) {
    console.error('Image diagnosis failed:', error.message);
    return unavailable(`Image diagnosis failed: ${error.message}`);
  }
}

/**
 * Analyse a recording of an engine.
 *
 * @param {string} filePath Absolute path to the uploaded audio file
 * @returns {Promise<Object>} `{available: true, detected, engineStatus, confidence, rationale, model}`
 *   or `{available: false, reason}`
 */
async function analyzeAudio(filePath) {
  if (!isConfigured()) {
    return unavailable('Audio diagnosis is not configured: set GEMINI_API_KEY to enable it.');
  }

  const mimeType = mimeTypeFor(filePath);
  if (!mimeType || !mimeType.startsWith('audio/')) {
    return unavailable('Unsupported audio format.');
  }

  try {
    const result = await callModel(AUDIO_PROMPT, filePath, mimeType);
    const engineStatus = ENGINE_STATUSES.includes(result.engineStatus)
      ? result.engineStatus
      : 'unknown';

    return {
      available: true,
      detected: engineStatus !== 'normal' && engineStatus !== 'unknown',
      engineStatus,
      confidence: clampConfidence(result.confidence),
      rationale: typeof result.rationale === 'string' ? result.rationale : '',
      model: MODEL,
    };
  } catch (error) {
    console.error('Audio diagnosis failed:', error.message);
    return unavailable(`Audio diagnosis failed: ${error.message}`);
  }
}

module.exports = { analyzeImage, analyzeAudio, isConfigured };
