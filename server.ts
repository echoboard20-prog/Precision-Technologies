import express from 'express';
import { createServer as createViteServer } from 'vite';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import dotenv from 'dotenv';
import path from 'path';
import {
  stripMarkdownJsonFences,
  normalizeCadSpec,
  deterministicMockParser,
} from './src/engine/cadNormalizer.ts';

dotenv.config();

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json({ limit: '10mb' }));

// Shared Gemini client setup with mandatory telemetry header
const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: {
    headers: {
      'User-Agent': 'aistudio-build',
    },
  },
});

// CAD Parsing API Route
app.post('/api/cad/parse', async (req, res) => {
  try {
    const { prompt, useHighThinking = true, forceOfflineMock = false } = req.body;

    if (!prompt || typeof prompt !== 'string') {
      return res.status(400).json({ error: 'Specification prompt is required.' });
    }

    const systemInstruction = `You are a Principal Industrial CAD/CAM Software Engineer and Machining Specialist.
Your task is to parse industrial part descriptions, drawings, or machining specifications into a strict geometric CAD JSON structure.

Rules:
1. Always parse part dimensions in millimeters (mm).
2. Default material if unspecified: Aluminum_6061. Certified materials: ["Aluminum_6061", "Steel_1018", "Brass_C360", "Delrin", "Tool_Steel_D2"]. If the user explicitly specifies an uncertified material (e.g., Titanium, Stainless 304, Cast Iron, Copper, ABS), preserve that exact material name (e.g., "Titanium_6Al4V", "Stainless_304", "Cast_Iron") so the deterministic safety guardrail engine flags and rejects it.
3. Extract or compute sensible hole coordinates (X, Y from bottom-left datum 0,0), diameters (mm), and depths (mm).
4. Extract or compute rectangular or circular pockets with coordinate centers, dimensions, and depths.
5. Extract cooling channels if this is a mold core or insert.
6. Provide sensible machining parameters: tool diameter (e.g., 6.0mm or 10.0mm endmill), feed rate (500 - 1600 mm/min), spindle speed (3000 - 10000 RPM).
7. If the user explicitly specifies dangerous hole coordinates near an edge, preserve those exact coordinates so the deterministic safety guardrail engine can audit and flag them. Otherwise keep hole centers at least (diameter/2 + 5mm) away from any boundary.
8. Provide an engineering reasoning summary explaining the design choices, tool selection, and vise clamping strategy.`;

    let parsedSpec = null;
    let source: 'gemini-ai' | 'deterministic-fallback' = 'deterministic-fallback';
    let parseWarning: string | undefined;

    if (!forceOfflineMock && process.env.GEMINI_API_KEY) {
      try {
        const geminiPromise = ai.models.generateContent({
          model: 'gemini-3.8-flash',
          contents: `Parse this CNC machining requirement into the requested JSON schema: "${prompt}"`,
          config: {
            systemInstruction,
            responseMimeType: 'application/json',
            ...(useHighThinking ? { thinkingConfig: { thinkingLevel: ThinkingLevel.HIGH } } : {}),
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                part_name: { type: Type.STRING },
                material: { type: Type.STRING },
                length_mm: { type: Type.NUMBER },
                width_mm: { type: Type.NUMBER },
                thickness_mm: { type: Type.NUMBER },
                corner_fillet_mm: { type: Type.NUMBER },
                chamfer_mm: { type: Type.NUMBER },
                holes: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      id: { type: Type.STRING },
                      x: { type: Type.NUMBER },
                      y: { type: Type.NUMBER },
                      diameter: { type: Type.NUMBER },
                      depth: { type: Type.NUMBER },
                      type: { type: Type.STRING, enum: ['thru', 'blind', 'counterbore'] },
                      thread: { type: Type.STRING },
                    },
                    required: ['id', 'x', 'y', 'diameter', 'depth', 'type'],
                  },
                },
                pockets: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      id: { type: Type.STRING },
                      x: { type: Type.NUMBER },
                      y: { type: Type.NUMBER },
                      width: { type: Type.NUMBER },
                      length: { type: Type.NUMBER },
                      depth: { type: Type.NUMBER },
                      corner_radius: { type: Type.NUMBER },
                      type: { type: Type.STRING, enum: ['rectangular', 'circular'] },
                    },
                    required: ['id', 'x', 'y', 'width', 'length', 'depth', 'corner_radius', 'type'],
                  },
                },
                cooling_channels: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      id: { type: Type.STRING },
                      diameter: { type: Type.NUMBER },
                      y_offset: { type: Type.NUMBER },
                      inlet_x: { type: Type.NUMBER },
                      outlet_x: { type: Type.NUMBER },
                    },
                    required: ['id', 'diameter', 'y_offset', 'inlet_x', 'outlet_x'],
                  },
                },
                machining_strategy: {
                  type: Type.OBJECT,
                  properties: {
                    tool_diameter: { type: Type.NUMBER },
                    stepover_percent: { type: Type.NUMBER },
                    feed_rate_mm_min: { type: Type.NUMBER },
                    plunge_rate_mm_min: { type: Type.NUMBER },
                    spindle_speed_rpm: { type: Type.NUMBER },
                    coolant: { type: Type.BOOLEAN },
                  },
                  required: [
                    'tool_diameter',
                    'stepover_percent',
                    'feed_rate_mm_min',
                    'plunge_rate_mm_min',
                    'spindle_speed_rpm',
                    'coolant',
                  ],
                },
                reasoning_summary: { type: Type.STRING },
              },
              required: [
                'part_name',
                'material',
                'length_mm',
                'width_mm',
                'thickness_mm',
                'holes',
                'machining_strategy',
                'reasoning_summary',
              ],
            },
          },
        });

        const timeoutPromise = new Promise((_, reject) =>
          setTimeout(() => reject(new Error('AI inference timeout (15s)')), 15000)
        );

        const response: any = await Promise.race([geminiPromise, timeoutPromise]);
        const rawText = response?.text;

        if (!rawText || typeof rawText !== 'string') {
          throw new Error('Gemini returned an empty response body.');
        }

        // Strip markdown fences (```json ... ```) before JSON.parse()
        const cleanedJson = stripMarkdownJsonFences(rawText);
        const rawObj = JSON.parse(cleanedJson);
        parsedSpec = normalizeCadSpec(rawObj);
        source = 'gemini-ai';
      } catch (geminiErr: any) {
        parseWarning = `Gemini AI parse fell back to deterministic engine: ${geminiErr?.message || 'Malformed response'}`;
        console.warn(parseWarning);
      }
    } else if (!forceOfflineMock && !process.env.GEMINI_API_KEY) {
      parseWarning = 'Server GEMINI_API_KEY is not configured; using deterministic offline parser.';
    }

    // Deterministic fallback parser if offline mode requested or Gemini failed/unavailable
    if (!parsedSpec) {
      parsedSpec = deterministicMockParser(prompt);
      source = 'deterministic-fallback';
    }

    return res.json({
      success: true,
      source,
      warning: parseWarning,
      spec: parsedSpec,
    });
  } catch (error: any) {
    console.error('CAD parse server error:', error);
    return res.status(500).json({
      error: error?.message || 'Internal server error processing CAD specification.',
    });
  }
});

// Start Express with Vite integration
async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(path.resolve('dist')));
    app.get('*', (_req, res) => {
      res.sendFile(path.resolve('dist', 'index.html'));
    });
  }

  app.listen(PORT, () => {
    console.log(`Precision CAD/CAM Automation Platform running on port ${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Server startup failure:', err);
});
