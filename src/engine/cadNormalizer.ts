import { PartSpec, MaterialType, HoleSpec, PocketSpec } from '../types/cad';
import { SAFETY_BOUNDS } from './guardrails';

export const SUPPORTED_SPEC_EXTENSIONS = [
  '.json',
  '.txt',
  '.csv',
  '.md',
  '.step',
  '.stp',
  '.dxf',
] as const;

export const MAX_UPLOAD_BYTES = 2 * 1024 * 1024; // 2 MB text spec cap

export interface UploadedSpecParseResult {
  mode: 'direct_spec' | 'prompt_text';
  filename: string;
  extension: string;
  spec?: PartSpec;
  prompt?: string;
  summary: string;
}

/**
 * Strips markdown code fences (```json ... ``` or ``` ... ```) and trims whitespace
 * before JSON.parse() so Gemini responses never fail on fenced formatting.
 */
export function stripMarkdownJsonFences(rawText: string): string {
  let cleaned = rawText.trim();
  cleaned = cleaned.replace(/^```(?:json)?\s*\r?\n?/i, '');
  cleaned = cleaned.replace(/\r?\n?\s*```\s*$/i, '');
  cleaned = cleaned.trim();

  const firstBrace = cleaned.indexOf('{');
  const lastBrace = cleaned.lastIndexOf('}');
  if (firstBrace !== -1 && lastBrace > firstBrace) {
    cleaned = cleaned.slice(firstBrace, lastBrace + 1);
  }
  return cleaned;
}

function resolveMaterialLabel(rawMaterial: unknown): MaterialType | string {
  if (typeof rawMaterial !== 'string' || !rawMaterial.trim()) {
    return 'Aluminum_6061';
  }
  const normalized = rawMaterial.trim().replace(/\s+/g, '_');
  const matched = SAFETY_BOUNDS.allowed_materials.find(
    (allowed) => allowed.toLowerCase() === normalized.toLowerCase()
  );
  // Preserve unrecognized materials verbatim so deterministic guardrails explicitly reject them
  return matched || normalized;
}

/**
 * Validates and normalizes any parsed JSON CAD specification into a strict PartSpec.
 * Preserves invalid/unsafe dimensions and uncertified materials so runDeterministicGuardrails
 * audits and blocks unsafe inputs instead of silently masking them.
 */
export function normalizeCadSpec(raw: any): PartSpec {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    throw new Error('Malformed CAD JSON: expected a top-level JSON object.');
  }

  const length_mm = Number(raw.length_mm);
  const width_mm = Number(raw.width_mm);
  const thickness_mm = Number(raw.thickness_mm);

  if (!Number.isFinite(length_mm) || !Number.isFinite(width_mm) || !Number.isFinite(thickness_mm)) {
    throw new Error(
      'Malformed CAD JSON: length_mm, width_mm, and thickness_mm must be finite numbers.'
    );
  }

  const material = resolveMaterialLabel(raw.material);

  // Normalize holes (supporting either `diameter` or `radius` from AI/file output)
  const rawHoles = Array.isArray(raw.holes) ? raw.holes : [];
  const holes: HoleSpec[] = rawHoles.map((h: any, idx: number) => {
    const hasDia = h && h.diameter !== undefined;
    const hasRad = h && h.radius !== undefined;
    const diameter = hasDia
      ? Number(h.diameter)
      : hasRad
      ? Number(h.radius) * 2
      : 10;

    return {
      id: String(h?.id || `h${idx + 1}`),
      x: h && h.x !== undefined ? Number(h.x) : 15,
      y: h && h.y !== undefined ? Number(h.y) : 15,
      diameter,
      depth: h && h.depth !== undefined ? Number(h.depth) : thickness_mm,
      type: h?.type === 'blind' || h?.type === 'counterbore' ? h.type : 'thru',
      thread: h?.thread ? String(h.thread) : undefined,
    };
  });

  // Normalize pockets (accept both singular `pocket` and `pockets` array)
  const pockets: PocketSpec[] = [];
  if (Array.isArray(raw.pockets)) {
    raw.pockets.forEach((p: any, idx: number) => {
      if (p && typeof p === 'object') {
        pockets.push({
          id: String(p.id || `p${idx + 1}`),
          x: p.x !== undefined ? Number(p.x) : length_mm / 2,
          y: p.y !== undefined ? Number(p.y) : width_mm / 2,
          width: p.width !== undefined ? Number(p.width) : 40,
          length: p.length !== undefined ? Number(p.length) : 60,
          depth: p.depth !== undefined ? Number(p.depth) : 5,
          corner_radius: p.corner_radius !== undefined ? Number(p.corner_radius) : 5,
          type: p.type === 'circular' ? 'circular' : 'rectangular',
        });
      }
    });
  } else if (raw.pocket && typeof raw.pocket === 'object') {
    const p = raw.pocket;
    pockets.push({
      id: String(p.id || 'p1'),
      x: p.x !== undefined ? Number(p.x) : length_mm / 2,
      y: p.y !== undefined ? Number(p.y) : width_mm / 2,
      width: p.width !== undefined ? Number(p.width) : 40,
      length: p.length !== undefined ? Number(p.length) : 60,
      depth: p.depth !== undefined ? Number(p.depth) : 5,
      corner_radius: p.corner_radius !== undefined ? Number(p.corner_radius) : 5,
      type: p.type === 'circular' ? 'circular' : 'rectangular',
    });
  }

  const cooling_channels = Array.isArray(raw.cooling_channels) ? raw.cooling_channels : [];

  const isSteel = material === 'Steel_1018' || material === 'Tool_Steel_D2';
  const rawStrat = raw.machining_strategy || {};

  return {
    part_name: String(raw.part_name || 'Precision_CAD_Part').trim().replace(/\s+/g, '_') || 'Precision_CAD_Part',
    material,
    length_mm,
    width_mm,
    thickness_mm,
    corner_fillet_mm: Number.isFinite(Number(raw.corner_fillet_mm)) ? Number(raw.corner_fillet_mm) : 4,
    chamfer_mm: Number.isFinite(Number(raw.chamfer_mm)) ? Number(raw.chamfer_mm) : 1,
    holes,
    pockets,
    cooling_channels,
    machining_strategy: {
      tool_diameter: rawStrat.tool_diameter !== undefined ? Number(rawStrat.tool_diameter) : 8.0,
      stepover_percent: rawStrat.stepover_percent !== undefined ? Number(rawStrat.stepover_percent) : 45,
      feed_rate_mm_min:
        rawStrat.feed_rate_mm_min !== undefined
          ? Number(rawStrat.feed_rate_mm_min)
          : isSteel
          ? 650
          : 1200,
      plunge_rate_mm_min:
        rawStrat.plunge_rate_mm_min !== undefined ? Number(rawStrat.plunge_rate_mm_min) : 250,
      spindle_speed_rpm:
        rawStrat.spindle_speed_rpm !== undefined
          ? Number(rawStrat.spindle_speed_rpm)
          : isSteel
          ? 3800
          : 7200,
      coolant: typeof rawStrat.coolant === 'boolean' ? rawStrat.coolant : true,
    },
    reasoning_summary: raw.reasoning_summary
      ? String(raw.reasoning_summary)
      : `Parsed ${length_mm}×${width_mm}×${thickness_mm}mm ${material} workpiece with ${holes.length} hole(s).`,
  };
}

/**
 * Deterministic rule-based offline CAD parser.
 * Guarantees quick-test evaluation never dead-ends offline, while preserving
 * unsafe dimensions, edge breaches, and uncertified alloys so guardrails can catch them.
 */
export function deterministicMockParser(prompt: string): PartSpec {
  const p = prompt.toLowerCase();

  // Extract material — explicitly preserve uncertified materials so guardrails audit & reject them
  let material: MaterialType | string = 'Aluminum_6061';
  if (p.includes('titanium') || p.includes('ti-6al') || p.includes('ti6al')) {
    material = 'Titanium_6Al4V';
  } else if (p.includes('inconel')) {
    material = 'Inconel_718';
  } else if (p.includes('cast iron')) {
    material = 'Cast_Iron';
  } else if (p.includes('stainless') || p.includes('304') || p.includes('316l') || p.includes('316 ')) {
    material = 'Stainless_304';
  } else if (p.includes('copper')) {
    material = 'Copper_C110';
  } else if (p.includes('polycarbonate') || p.includes('lexan')) {
    material = 'Polycarbonate';
  } else if (/\babs\b/.test(p)) {
    material = 'ABS_Plastic';
  } else if (p.includes('d2') || p.includes('tool steel')) {
    material = 'Tool_Steel_D2';
  } else if (p.includes('steel') || p.includes('1018')) {
    material = 'Steel_1018';
  } else if (p.includes('brass') || p.includes('c360')) {
    material = 'Brass_C360';
  } else if (p.includes('delrin') || p.includes('acetal') || p.includes('pom')) {
    material = 'Delrin';
  }

  // Match "150x100x12", "150 x 100 x 12", OR "150mm by 100mm, 12mm thick"
  let length = 150;
  let width = 100;
  let thickness = 12;

  const tripleMatch = p.match(
    /(-?\d+(?:\.\d+)?)\s*(?:mm)?\s*(?:x|by|\*|,)\s*(-?\d+(?:\.\d+)?)\s*(?:mm)?\s*(?:x|by|\*|,)\s*(-?\d+(?:\.\d+)?)/i
  );

  if (tripleMatch) {
    length = parseFloat(tripleMatch[1]);
    width = parseFloat(tripleMatch[2]);
    thickness = parseFloat(tripleMatch[3]);
  } else {
    const byTwoMatch = p.match(/(-?\d+(?:\.\d+)?)\s*(?:mm)?\s*(?:x|by|\*)\s*(-?\d+(?:\.\d+)?)/i);
    if (byTwoMatch) {
      length = parseFloat(byTwoMatch[1]);
      width = parseFloat(byTwoMatch[2]);
    }
    const thickMatch = p.match(/(-?\d+(?:\.\d+)?)\s*mm\s*(?:thick|thickness)/i);
    if (thickMatch) {
      thickness = parseFloat(thickMatch[1]);
    }
  }

  // Extract hole diameter & thread spec
  let holeDiameter = 10;
  let thread = 'M10';
  const mMatch = p.match(/\bm(\d+(?:\.\d+)?)\b/i);
  if (mMatch) {
    holeDiameter = parseFloat(mMatch[1]);
    thread = `M${holeDiameter}`;
  } else {
    const diaMatch = p.match(/(\d+(?:\.\d+)?)\s*mm\s*(?:dia|diameter|hole)/i);
    if (diaMatch) {
      holeDiameter = parseFloat(diaMatch[1]);
      thread = `⌀${holeDiameter}`;
    }
  }

  // Detect explicit coordinate tests (including negative or edge-breaching coords)
  const explicitXMatch = p.match(/\bx\s*[:=]\s*(-?\d+(?:\.\d+)?)/i);
  const explicitYMatch = p.match(/\by\s*[:=]\s*(-?\d+(?:\.\d+)?)/i);

  const holes: HoleSpec[] = [];
  if (explicitXMatch || explicitYMatch) {
    const hx = explicitXMatch ? parseFloat(explicitXMatch[1]) : 15;
    const hy = explicitYMatch ? parseFloat(explicitYMatch[1]) : 15;
    holes.push({
      id: 'h1',
      x: hx,
      y: hy,
      diameter: holeDiameter,
      depth: thickness,
      type: 'thru',
      thread,
    });
  } else {
    const margin = Math.max(holeDiameter / 2 + 10, 15);
    holes.push(
      { id: 'h1', x: margin, y: margin, diameter: holeDiameter, depth: thickness, type: 'thru', thread },
      { id: 'h2', x: length - margin, y: margin, diameter: holeDiameter, depth: thickness, type: 'thru', thread },
      { id: 'h3', x: length - margin, y: width - margin, diameter: holeDiameter, depth: thickness, type: 'thru', thread },
      { id: 'h4', x: margin, y: width - margin, diameter: holeDiameter, depth: thickness, type: 'thru', thread }
    );
  }

  // Extract optional feed/spindle overrides if written in prompt
  const feedMatch = p.match(/feed(?:\s*rate)?\s*[:=]?\s*(\d+(?:\.\d+)?)\s*(?:mm\/min)?/i);
  const rpmMatch = p.match(/(\d+(?:\.\d+)?)\s*rpm/i);

  // Extract optional pocket
  const pockets: PocketSpec[] = [];
  if (p.includes('pocket') || p.includes('recess') || p.includes('cavity') || p.includes('insert')) {
    const pktMatch = p.match(
      /pocket\s*(?:of|size|:)?\s*(\d+(?:\.\d+)?)\s*x\s*(\d+(?:\.\d+)?)\s*(?:x\s*(\d+(?:\.\d+)?))?/i
    );
    pockets.push({
      id: 'p1',
      x: length / 2,
      y: width / 2,
      length: pktMatch ? parseFloat(pktMatch[1]) : Math.max(40, length * 0.4),
      width: pktMatch ? parseFloat(pktMatch[2]) : Math.max(30, width * 0.4),
      depth: pktMatch && pktMatch[3] ? parseFloat(pktMatch[3]) : Math.min(Math.max(thickness, 2) * 0.45, 5),
      corner_radius: 5,
      type: 'rectangular',
    });
  }

  // Cooling channels if mold
  const cooling_channels = [];
  if (p.includes('cooling') || p.includes('mould') || p.includes('mold') || p.includes('passage')) {
    cooling_channels.push(
      { id: 'c1', diameter: 8, y_offset: width * 0.3, inlet_x: 0, outlet_x: length },
      { id: 'c2', diameter: 8, y_offset: width * 0.7, inlet_x: 0, outlet_x: length }
    );
  }

  const isSteel = material === 'Steel_1018' || material === 'Tool_Steel_D2';

  return {
    part_name: p.includes('mould') || p.includes('mold') ? 'Mold_Core_Insert' : 'Precision_Mounting_Plate',
    material,
    length_mm: length,
    width_mm: width,
    thickness_mm: thickness,
    corner_fillet_mm: 5,
    chamfer_mm: 1,
    holes,
    pockets,
    cooling_channels,
    machining_strategy: {
      tool_diameter: 8.0,
      stepover_percent: 45,
      feed_rate_mm_min: feedMatch ? parseFloat(feedMatch[1]) : isSteel ? 650 : 1200,
      plunge_rate_mm_min: 250,
      spindle_speed_rpm: rpmMatch ? parseFloat(rpmMatch[1]) : isSteel ? 3800 : 7200,
      coolant: true,
    },
    reasoning_summary: `Parsed ${material} billet stock (${length}×${width}×${thickness}mm) via deterministic offline parser with ${holes.length} hole(s)${pockets.length ? ` and ${pockets.length} pocket(s)` : ''}.`,
  };
}

/**
 * Parses uploaded client CAD/spec files (.json, .csv, .txt, .md, .step, .stp, .dxf)
 * with explicit validation against empty, binary, oversized, or malformed inputs.
 */
export function parseUploadedSpecFile(filename: string, rawContent: string): UploadedSpecParseResult {
  const cleanName = (filename || 'uploaded_spec').trim();
  const extMatch = cleanName.toLowerCase().match(/(\.[a-z0-9]+)$/);
  const ext = extMatch ? extMatch[1] : '';

  if (!SUPPORTED_SPEC_EXTENSIONS.includes(ext as (typeof SUPPORTED_SPEC_EXTENSIONS)[number])) {
    throw new Error(
      `Unsupported file format "${ext || 'unknown'}". Accepted formats: ${SUPPORTED_SPEC_EXTENSIONS.join(', ')}.`
    );
  }

  if (typeof rawContent !== 'string') {
    throw new Error('Could not read file content as UTF-8 text.');
  }

  // Strip UTF-8 BOM if present
  const content = rawContent.replace(/^\uFEFF/, '');

  if (!content.trim()) {
    throw new Error(`File "${cleanName}" is empty (0 bytes of specification text).`);
  }

  // Detect null bytes or binary content
  if (content.includes('\u0000')) {
    throw new Error(`File "${cleanName}" appears to contain binary data and cannot be parsed as a text/CAD spec.`);
  }

  if (ext === '.json') {
    let parsed: any;
    try {
      parsed = JSON.parse(stripMarkdownJsonFences(content));
    } catch (err: any) {
      throw new Error(`Invalid JSON syntax in "${cleanName}": ${err?.message || 'Parse failure'}`);
    }

    if (parsed && typeof parsed === 'object' && typeof parsed.prompt === 'string' && parsed.length_mm === undefined) {
      return {
        mode: 'prompt_text',
        filename: cleanName,
        extension: ext,
        prompt: parsed.prompt.trim(),
        summary: `Loaded prompt from ${cleanName}`,
      };
    }

    const spec = normalizeCadSpec(parsed);
    return {
      mode: 'direct_spec',
      filename: cleanName,
      extension: ext,
      spec,
      prompt: `${spec.material.replace(/_/g, ' ')} ${spec.part_name.replace(/_/g, ' ')} ${spec.length_mm}x${spec.width_mm}x${spec.thickness_mm}mm with ${spec.holes.length} hole(s)`,
      summary: `Parsed structured JSON spec (${spec.length_mm}×${spec.width_mm}×${spec.thickness_mm}mm, ${spec.holes.length} holes) from ${cleanName}`,
    };
  }

  if (ext === '.csv') {
    const lines = content
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter((l) => l.length > 0 && !l.startsWith('#'));

    if (lines.length === 0) {
      throw new Error(`CSV file "${cleanName}" contains no data rows.`);
    }

    const rows = lines.map((line) => line.split(',').map((cell) => cell.trim().replace(/^"|"$/g, '')));
    const header = rows[0].map((h) => h.toLowerCase());

    // Pattern A: Standard tabular CSV with length_mm/width_mm/thickness_mm columns
    if (header.includes('length_mm') && header.includes('width_mm') && header.includes('thickness_mm')) {
      if (rows.length < 2) {
        throw new Error(`CSV file "${cleanName}" has a header row but no specification data row.`);
      }
      const firstRow = rows[1];
      const getCol = (colName: string) => {
        const idx = header.indexOf(colName);
        return idx >= 0 ? firstRow[idx] : undefined;
      };

      const holes: any[] = [];
      rows.slice(1).forEach((r, rIdx) => {
        const xIdx = header.indexOf('hole_x');
        const yIdx = header.indexOf('hole_y');
        const dIdx = header.indexOf('hole_diameter');
        if (xIdx >= 0 && yIdx >= 0 && r[xIdx] && r[yIdx]) {
          holes.push({
            id: `h${rIdx + 1}`,
            x: Number(r[xIdx]),
            y: Number(r[yIdx]),
            diameter: dIdx >= 0 && r[dIdx] ? Number(r[dIdx]) : 10,
            depth: Number(getCol('thickness_mm')),
            type: 'thru',
          });
        }
      });

      const spec = normalizeCadSpec({
        part_name: getCol('part_name') || cleanName.replace(/\.csv$/i, ''),
        material: getCol('material') || 'Aluminum_6061',
        length_mm: Number(getCol('length_mm')),
        width_mm: Number(getCol('width_mm')),
        thickness_mm: Number(getCol('thickness_mm')),
        holes,
        machining_strategy: {
          feed_rate_mm_min: getCol('feed_rate_mm_min') ? Number(getCol('feed_rate_mm_min')) : undefined,
          spindle_speed_rpm: getCol('spindle_speed_rpm') ? Number(getCol('spindle_speed_rpm')) : undefined,
        },
      });

      return {
        mode: 'direct_spec',
        filename: cleanName,
        extension: ext,
        spec,
        prompt: `${spec.material.replace(/_/g, ' ')} ${spec.part_name.replace(/_/g, ' ')} ${spec.length_mm}x${spec.width_mm}x${spec.thickness_mm}mm from ${cleanName}`,
        summary: `Parsed tabular CSV CAD spec (${spec.length_mm}×${spec.width_mm}×${spec.thickness_mm}mm) from ${cleanName}`,
      };
    }

    // Pattern B: Key-value CSV (e.g. "part_name,Plate" / "length_mm,150" / "hole,20,20,10,12,thru")
    const kvMap: Record<string, string> = {};
    const kvHoles: any[] = [];
    rows.forEach((cols) => {
      const k = (cols[0] || '').toLowerCase();
      if (k === 'hole' && cols.length >= 4) {
        kvHoles.push({
          id: `h${kvHoles.length + 1}`,
          x: Number(cols[1]),
          y: Number(cols[2]),
          diameter: Number(cols[3]),
          depth: cols[4] ? Number(cols[4]) : undefined,
          type: cols[5] === 'blind' || cols[5] === 'counterbore' ? cols[5] : 'thru',
        });
      } else if (cols.length >= 2 && k) {
        kvMap[k] = cols[1];
      }
    });

    if (kvMap.length_mm !== undefined && kvMap.width_mm !== undefined && kvMap.thickness_mm !== undefined) {
      const spec = normalizeCadSpec({
        part_name: kvMap.part_name || cleanName.replace(/\.csv$/i, ''),
        material: kvMap.material || 'Aluminum_6061',
        length_mm: Number(kvMap.length_mm),
        width_mm: Number(kvMap.width_mm),
        thickness_mm: Number(kvMap.thickness_mm),
        holes: kvHoles,
        machining_strategy: {
          feed_rate_mm_min: kvMap.feed_rate_mm_min ? Number(kvMap.feed_rate_mm_min) : undefined,
          spindle_speed_rpm: kvMap.spindle_speed_rpm ? Number(kvMap.spindle_speed_rpm) : undefined,
        },
      });

      return {
        mode: 'direct_spec',
        filename: cleanName,
        extension: ext,
        spec,
        prompt: `${spec.material.replace(/_/g, ' ')} ${spec.part_name.replace(/_/g, ' ')} ${spec.length_mm}x${spec.width_mm}x${spec.thickness_mm}mm with ${spec.holes.length} hole(s)`,
        summary: `Parsed key-value CSV CAD spec (${spec.length_mm}×${spec.width_mm}×${spec.thickness_mm}mm, ${spec.holes.length} holes) from ${cleanName}`,
      };
    }

    throw new Error(
      `CSV "${cleanName}" must either contain header columns (length_mm, width_mm, thickness_mm) or key-value rows for length_mm, width_mm, and thickness_mm.`
    );
  }

  // .txt, .md, .step, .stp, .dxf -> send readable ASCII specification to parser pipeline
  const normalizedText = content.replace(/\r\n/g, '\n').trim();
  const truncatedText = normalizedText.length > 6000 ? normalizedText.slice(0, 6000) : normalizedText;

  return {
    mode: 'prompt_text',
    filename: cleanName,
    extension: ext,
    prompt: truncatedText,
    summary: `Loaded ${normalizedText.length.toLocaleString()} chars from ${cleanName} for CAD parsing`,
  };
}
