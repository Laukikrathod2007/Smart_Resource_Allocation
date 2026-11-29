import { GoogleGenAI, Modality, Type } from '@google/genai';
import { WebSocketServer } from 'ws';

const MODEL_FAST = 'gemini-4-hydrogen';
const MODEL_LIVE = 'gemini-3.8-live';

function getAiClient() {
  const apiKey = (process.env.GEMINI_API_KEY || '').trim();
  if (!apiKey) return null;
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

export async function extractIncidentWithSdk(inputText) {
  const ai = getAiClient();
  if (!ai) return null;

  const prompt =
    'Extract structured community-need data from this message (which may be English, Hindi, Marathi, or Hinglish). ' +
    'Only return a positive integer for people_affected if the message explicitly mentions or strongly quantifies people/families; otherwise return null.\n\n' +
    `Message: ${String(inputText || '').slice(0, 2000)}`;

  const response = await ai.models.generateContent({
    model: MODEL_FAST,
    contents: prompt,
    config: {
      temperature: 0.1,
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          type: {
            type: Type.STRING,
            enum: ['food', 'water', 'medical', 'shelter', 'rescue', 'general'],
          },
          severity: {
            type: Type.INTEGER,
            description: 'Urgency integer from 1 (low) to 10 (critical emergency)',
          },
          people_affected: {
            type: Type.INTEGER,
            nullable: true,
          },
          description: {
            type: Type.STRING,
            description: 'Concise English summary of the request',
          },
        },
        required: ['type', 'severity', 'description'],
      },
    },
  });

  const text = response?.text;
  if (!text) return null;
  return JSON.parse(text);
}

export function formatGroundingPlaces(candidate) {
  const metadata = candidate?.groundingMetadata;
  const chunks = Array.isArray(metadata?.groundingChunks) ? metadata.groundingChunks : [];
  const places = [];
  for (const chunk of chunks) {
    if (!chunk?.maps) continue;
    const snippets = Array.isArray(chunk.maps.placeAnswerSources?.reviewSnippets)
      ? chunk.maps.placeAnswerSources.reviewSnippets
          .map((s) => ({
            text: String(s?.content || s?.text || '').trim(),
            author: String(s?.authorAttribution?.displayName || '').trim(),
          }))
          .filter((s) => s.text.length > 0)
          .slice(0, 2)
      : [];
    places.push({
      title: String(chunk.maps.title || 'Verified place').trim(),
      uri: String(chunk.maps.uri || '').trim(),
      placeId: chunk.maps.placeId || null,
      snippets,
    });
  }
  return {
    places,
    googleMapsWidgetContextToken: metadata?.googleMapsWidgetContextToken || null,
  };
}

export async function findNearbyFacilities({ query, latitude, longitude }) {
  const ai = getAiClient();
  if (!ai) {
    const err = new Error('GEMINI_API_KEY is not configured');
    err.status = 503;
    throw err;
  }

  const lat = Number(latitude);
  const lon = Number(longitude);
  const hasCoords = Number.isFinite(lat) && Number.isFinite(lon) && lat >= -90 && lat <= 90 && lon >= -180 && lon <= 180;

  const config = {
    tools: [{ googleMaps: {} }],
  };
  if (hasCoords) {
    config.toolConfig = {
      retrievalConfig: {
        latLng: { latitude: lat, longitude: lon },
      },
    };
  }

  const prompt =
    `Find verified nearby emergency and relief facilities matching: "${String(query || '').slice(0, 300)}". ` +
    'Include hospitals, clinics, municipal relief shelters, pharmacies, or clean drinking water distribution hubs if relevant. ' +
    'Summarize clearly for NGO field coordinators with practical distance/landmark notes.';

  const response = await ai.models.generateContent({
    model: MODEL_FAST,
    contents: prompt,
    config,
  });

  const candidate = response?.candidates?.[0];
  const { places, googleMapsWidgetContextToken } = formatGroundingPlaces(candidate);
  return {
    text: String(response?.text || '').trim(),
    places,
    googleMapsWidgetContextToken,
  };
}

export function formatSearchSources(candidate) {
  const metadata = candidate?.groundingMetadata;
  const chunks = Array.isArray(metadata?.groundingChunks) ? metadata.groundingChunks : [];
  const sources = [];
  const seen = new Set();
  for (const chunk of chunks) {
    const uri = String(chunk?.web?.uri || '').trim();
    const title = String(chunk?.web?.title || uri || 'Source').trim();
    if (!uri || seen.has(uri)) continue;
    seen.add(uri);
    sources.push({ title, uri });
  }
  return {
    sources,
    webSearchQueries: Array.isArray(metadata?.webSearchQueries) ? metadata.webSearchQueries : [],
  };
}

export async function fetchSituationBrief({ query, locationLabel = 'Mumbai, India' }) {
  const ai = getAiClient();
  if (!ai) {
    const err = new Error('GEMINI_API_KEY is not configured');
    err.status = 503;
    throw err;
  }

  const prompt =
    `Provide a concise, grounded field situational brief for NGO relief coordinators operating around ${String(locationLabel).slice(0, 120)}. ` +
    `Focus query: "${String(query || '').slice(0, 300)}". ` +
    'Report current weather/flood advisories, major road/transit disruptions, municipal relief announcements, and safety precautions with factual citations.';

  const response = await ai.models.generateContent({
    model: MODEL_FAST,
    contents: prompt,
    config: {
      tools: [{ googleSearch: {} }],
    },
  });

  const candidate = response?.candidates?.[0];
  const { sources, webSearchQueries } = formatSearchSources(candidate);
  return {
    text: String(response?.text || '').trim(),
    sources,
    webSearchQueries,
  };
}

export function attachLiveVoiceWss(httpServer, { verifyToken }) {
  const wss = new WebSocketServer({ noServer: true });

  httpServer.on('upgrade', async (req, socket, head) => {
    try {
      const url = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
      if (url.pathname !== '/live') {
        socket.destroy();
        return;
      }

      const token = url.searchParams.get('token') || '';
      const user = await verifyToken(token);
      if (!user) {
        socket.write('HTTP/1.1 401 Unauthorized\r\n\r\n');
        socket.destroy();
        return;
      }

      wss.handleUpgrade(req, socket, head, (ws) => {
        wss.emit('connection', ws, req, user);
      });
    } catch {
      socket.destroy();
    }
  });

  wss.on('connection', async (ws, _req, user) => {
    const ai = getAiClient();
    if (!ai) {
      ws.send(JSON.stringify({ type: 'error', message: 'GEMINI_API_KEY is not configured on the server.' }));
      ws.close(1011, 'Missing Gemini API key');
      return;
    }

    let session = null;
    let closed = false;

    const sendSafe = (payload) => {
      if (!closed && ws.readyState === 1) {
        ws.send(JSON.stringify(payload));
      }
    };

    try {
      session = await ai.live.connect({
        model: MODEL_LIVE,
        config: {
          responseModalities: [Modality.AUDIO],
          speechConfig: {
            voiceConfig: {
              prebuiltVoiceConfig: { voiceName: 'Zephyr' },
            },
          },
          inputAudioTranscription: {},
          outputAudioTranscription: {},
          systemInstruction:
            `You are a calm, concise NGO relief voice intake assistant speaking with ${user.full_name || user.email}. ` +
            'Help field coordinators log community emergencies in English, Hindi, Hinglish, or Marathi. ' +
            'Ask brief clarifying questions only for missing essentials: category (food, water, medical, shelter, rescue), ' +
            'exact landmark or ward, urgency, and approximate people affected (never guess headcounts). Keep spoken answers under 2 sentences.',
        },
        callbacks: {
          onopen: () => {
            sendSafe({ type: 'ready' });
          },
          onmessage: (msg) => {
            const parts = msg?.serverContent?.modelTurn?.parts;
            if (Array.isArray(parts)) {
              for (const part of parts) {
                if (part?.inlineData?.data) {
                  sendSafe({
                    type: 'audio',
                    data: part.inlineData.data,
                    mimeType: part.inlineData.mimeType || 'audio/pcm;rate=24000',
                  });
                }
              }
            }
            if (msg?.serverContent?.inputTranscription?.text) {
              sendSafe({
                type: 'input_transcript',
                text: msg.serverContent.inputTranscription.text,
              });
            }
            if (msg?.serverContent?.outputTranscription?.text) {
              sendSafe({
                type: 'output_transcript',
                text: msg.serverContent.outputTranscription.text,
              });
            }
            if (msg?.serverContent?.interrupted) {
              sendSafe({ type: 'interrupted' });
            }
            if (msg?.serverContent?.turnComplete) {
              sendSafe({ type: 'turn_complete' });
            }
          },
          onerror: (err) => {
            sendSafe({ type: 'error', message: err?.message || 'Live voice session error' });
          },
          onclose: () => {
            if (!closed) {
              closed = true;
              try {
                ws.close();
              } catch {
                // ignore
              }
            }
          },
        },
      });
    } catch (err) {
      sendSafe({ type: 'error', message: err?.message || 'Unable to connect to Gemini Live session' });
      ws.close();
      return;
    }

    ws.on('message', (raw) => {
      if (!session || closed) return;
      try {
        const msg = JSON.parse(raw.toString());
        if (msg.type === 'audio' && typeof msg.data === 'string' && msg.data.length > 0) {
          session.sendRealtimeInput({
            audio: {
              data: msg.data,
              mimeType: 'audio/pcm;rate=16000',
            },
          });
        } else if (msg.type === 'text' && typeof msg.text === 'string' && msg.text.trim()) {
          session.sendClientContent({
            turns: [{ role: 'user', parts: [{ text: msg.text.trim().slice(0, 1000) }] }],
            turnComplete: true,
          });
        }
      } catch {
        // ignore malformed frames
      }
    });

    ws.on('close', () => {
      closed = true;
      try {
        session?.close?.();
      } catch {
        // ignore
      }
    });
  });

  return wss;
}
