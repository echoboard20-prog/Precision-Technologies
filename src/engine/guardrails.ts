import { PartSpec, GuardrailResult, GuardrailCheck } from '../types/cad';

export const SAFETY_BOUNDS = {
  max_length: 1000.0, // mm (Standard 40-taper vertical machining center X-travel)
  min_length: 10.0,
  max_width: 800.0, // mm (Y-travel envelope)
  min_width: 10.0,
  max_thickness: 200.0, // mm (Z-height under spindle nose)
  min_thickness: 1.0, // mm (minimum thickness for vise clamping)
  min_edge_margin: 5.0, // mm clearance from hole edge/circumference to part perimeter
  min_hole_spacing: 6.0, // mm between adjacent hole edges to prevent structural shear
  max_feed_rate: 1800.0, // mm/min limit for safe prototype milling
  max_spindle_speed: 12000.0, // RPM
  min_feed_rate: 50.0,
  min_spindle_speed: 500.0,
  allowed_materials: [
    'Aluminum_6061',
    'Steel_1018',
    'Brass_C360',
    'Delrin',
    'Tool_Steel_D2',
  ],
  material_max_feeds: {
    Aluminum_6061: 1800.0,
    Brass_C360: 1600.0,
    Delrin: 1800.0,
    Steel_1018: 850.0,
    Tool_Steel_D2: 600.0,
  } as Record<string, number>,
};

export function runDeterministicGuardrails(spec: PartSpec): GuardrailResult {
  const errors: string[] = [];
  const warnings: string[] = [];
  const checks: GuardrailCheck[] = [];

  // 1. Material Verification
  if (!spec.material || !SAFETY_BOUNDS.allowed_materials.includes(spec.material)) {
    const matLabel = spec.material || 'Unspecified';
    errors.push(
      `Material "${matLabel}" is unsupported. Valid alloys: ${SAFETY_BOUNDS.allowed_materials.join(', ')}.`
    );
    checks.push({
      id: 'mat_check',
      category: 'SAFETY',
      status: 'FAIL',
      title: 'Material Certification',
      detail: `Uncertified alloy requested: ${matLabel}`,
      measured: matLabel,
      threshold: SAFETY_BOUNDS.allowed_materials.join(', '),
    });
  } else {
    checks.push({
      id: 'mat_check',
      category: 'SAFETY',
      status: 'PASS',
      title: 'Material Certification',
      detail: `Certified industrial stock: ${spec.material}`,
      measured: spec.material,
      threshold: 'Standard CNC Catalog',
    });
  }

  // 2. Machine Envelope Bounds (Length, Width, Thickness) — guard against NaN / <= 0
  if (!Number.isFinite(spec.length_mm) || spec.length_mm > SAFETY_BOUNDS.max_length) {
    errors.push(
      `Part Length (${spec.length_mm}mm) exceeds max machine bed envelope of ${SAFETY_BOUNDS.max_length}mm or is invalid.`
    );
    checks.push({
      id: 'dim_len',
      category: 'DIMENSION',
      status: 'FAIL',
      title: 'X-Travel Envelope',
      detail: 'Exceeds CNC 3-axis table physical limit',
      measured: `${spec.length_mm} mm`,
      threshold: `≤ ${SAFETY_BOUNDS.max_length} mm`,
    });
  } else if (spec.length_mm < SAFETY_BOUNDS.min_length) {
    errors.push(
      `Part Length (${spec.length_mm}mm) below minimum machinable dimension (${SAFETY_BOUNDS.min_length}mm).`
    );
    checks.push({
      id: 'dim_len',
      category: 'DIMENSION',
      status: 'FAIL',
      title: 'X-Travel Envelope',
      detail: 'Stock too small for standard vise jaws',
      measured: `${spec.length_mm} mm`,
      threshold: `≥ ${SAFETY_BOUNDS.min_length} mm`,
    });
  } else {
    checks.push({
      id: 'dim_len',
      category: 'DIMENSION',
      status: 'PASS',
      title: 'X-Travel Envelope',
      detail: 'Within standard CNC table limits',
      measured: `${spec.length_mm} mm`,
      threshold: `≤ ${SAFETY_BOUNDS.max_length} mm`,
    });
  }

  if (!Number.isFinite(spec.width_mm) || spec.width_mm > SAFETY_BOUNDS.max_width) {
    errors.push(
      `Part Width (${spec.width_mm}mm) exceeds max Y-travel machine limit of ${SAFETY_BOUNDS.max_width}mm or is invalid.`
    );
    checks.push({
      id: 'dim_width',
      category: 'DIMENSION',
      status: 'FAIL',
      title: 'Y-Travel Envelope',
      detail: 'Exceeds bridge/column clearance',
      measured: `${spec.width_mm} mm`,
      threshold: `≤ ${SAFETY_BOUNDS.max_width} mm`,
    });
  } else if (spec.width_mm < SAFETY_BOUNDS.min_width) {
    errors.push(
      `Part Width (${spec.width_mm}mm) below minimum machinable dimension (${SAFETY_BOUNDS.min_width}mm).`
    );
    checks.push({
      id: 'dim_width',
      category: 'DIMENSION',
      status: 'FAIL',
      title: 'Y-Travel Envelope',
      detail: 'Part too narrow for standard parallels',
      measured: `${spec.width_mm} mm`,
      threshold: `≥ ${SAFETY_BOUNDS.min_width} mm`,
    });
  } else {
    checks.push({
      id: 'dim_width',
      category: 'DIMENSION',
      status: 'PASS',
      title: 'Y-Travel Envelope',
      detail: 'Within machine clearance',
      measured: `${spec.width_mm} mm`,
      threshold: `≤ ${SAFETY_BOUNDS.max_width} mm`,
    });
  }

  // 3. Thickness & Clamping Rigidity
  if (!Number.isFinite(spec.thickness_mm) || spec.thickness_mm < SAFETY_BOUNDS.min_thickness) {
    errors.push(
      `Part thickness (${spec.thickness_mm}mm) is too thin for secure vise clamping (min ${SAFETY_BOUNDS.min_thickness}mm required).`
    );
    checks.push({
      id: 'dim_thick',
      category: 'SAFETY',
      status: 'FAIL',
      title: 'Vise Clamping Rigidity',
      detail: 'Stock thickness below safe mechanical grip threshold',
      measured: `${spec.thickness_mm} mm`,
      threshold: `≥ ${SAFETY_BOUNDS.min_thickness} mm`,
    });
  } else if (spec.thickness_mm > SAFETY_BOUNDS.max_thickness) {
    errors.push(
      `Thickness (${spec.thickness_mm}mm) exceeds max Z clearance under tool changer (${SAFETY_BOUNDS.max_thickness}mm).`
    );
    checks.push({
      id: 'dim_thick',
      category: 'DIMENSION',
      status: 'FAIL',
      title: 'Spindle Z-Clearance',
      detail: 'Tool collision hazard against stock top plane',
      measured: `${spec.thickness_mm} mm`,
      threshold: `≤ ${SAFETY_BOUNDS.max_thickness} mm`,
    });
  } else if (spec.thickness_mm < 3.5) {
    warnings.push(
      `Part thickness is under 3.5mm: workpiece may buckle or deform under standard hydraulic vise pressure; recommend vacuum chuck or sacrificial fixture.`
    );
    checks.push({
      id: 'dim_thick',
      category: 'SAFETY',
      status: 'WARN',
      title: 'Vise Clamping Rigidity',
      detail: 'Thin stock deformation risk under standard torque',
      measured: `${spec.thickness_mm} mm`,
      threshold: '≥ 3.5 mm recommended',
    });
  } else {
    checks.push({
      id: 'dim_thick',
      category: 'SAFETY',
      status: 'PASS',
      title: 'Vise Clamping Rigidity',
      detail: 'Adequate thickness for standard hydraulic vise clamping',
      measured: `${spec.thickness_mm} mm`,
      threshold: `[${SAFETY_BOUNDS.min_thickness} – ${SAFETY_BOUNDS.max_thickness}] mm`,
    });
  }

  // 4. Edge Margins & Hole Clearances
  const holes = spec.holes || [];
  let holeEdgeFailCount = 0;

  holes.forEach((h, idx) => {
    if (!Number.isFinite(h.diameter) || h.diameter <= 0 || !Number.isFinite(h.x) || !Number.isFinite(h.y)) {
      errors.push(`Hole #${idx + 1} has invalid non-numeric or non-positive geometry (X:${h.x}, Y:${h.y}, ⌀:${h.diameter}).`);
      holeEdgeFailCount++;
      return;
    }

    const radius = h.diameter / 2;
    const xMinDist = h.x - radius;
    const xMaxDist = spec.length_mm - (h.x + radius);
    const yMinDist = h.y - radius;
    const yMaxDist = spec.width_mm - (h.y + radius);

    if (xMinDist < SAFETY_BOUNDS.min_edge_margin || xMaxDist < SAFETY_BOUNDS.min_edge_margin) {
      errors.push(
        `Hole #${idx + 1} (${h.thread || `⌀${h.diameter}`}) at X:${h.x.toFixed(1)} violates edge safety clearance (min ${SAFETY_BOUNDS.min_edge_margin}mm required, found ${Math.min(xMinDist, xMaxDist).toFixed(2)}mm).`
      );
      holeEdgeFailCount++;
    }
    if (yMinDist < SAFETY_BOUNDS.min_edge_margin || yMaxDist < SAFETY_BOUNDS.min_edge_margin) {
      errors.push(
        `Hole #${idx + 1} (${h.thread || `⌀${h.diameter}`}) at Y:${h.y.toFixed(1)} violates edge safety clearance (min ${SAFETY_BOUNDS.min_edge_margin}mm required, found ${Math.min(yMinDist, yMaxDist).toFixed(2)}mm).`
      );
      holeEdgeFailCount++;
    }

    if (!Number.isFinite(h.depth) || h.depth <= 0) {
      errors.push(`Hole #${idx + 1} depth (${h.depth}mm) must be a positive number.`);
    } else if (h.depth > spec.thickness_mm && h.type !== 'thru') {
      errors.push(
        `Blind hole #${idx + 1} depth (${h.depth}mm) exceeds total stock thickness (${spec.thickness_mm}mm).`
      );
    }
  });

  // Inter-hole spacing check
  for (let i = 0; i < holes.length; i++) {
    for (let j = i + 1; j < holes.length; j++) {
      const h1 = holes[i];
      const h2 = holes[j];
      if (!Number.isFinite(h1.x) || !Number.isFinite(h1.y) || !Number.isFinite(h2.x) || !Number.isFinite(h2.y)) {
        continue;
      }
      const dist = Math.hypot(h1.x - h2.x, h1.y - h2.y);
      const minCenterDist = h1.diameter / 2 + h2.diameter / 2 + SAFETY_BOUNDS.min_hole_spacing;
      if (dist < h1.diameter / 2 + h2.diameter / 2) {
        errors.push(`Hole #${i + 1} and Hole #${j + 1} overlap each other (center distance: ${dist.toFixed(1)}mm).`);
      } else if (dist < minCenterDist) {
        warnings.push(
          `Wall thickness between Hole #${i + 1} and Hole #${j + 1} is under ${SAFETY_BOUNDS.min_hole_spacing}mm (${(dist - h1.diameter / 2 - h2.diameter / 2).toFixed(1)}mm), risking structural breakthrough during drill plunge.`
        );
      }
    }
  }

  checks.push({
    id: 'edge_clearance',
    category: 'MARGIN',
    status: holeEdgeFailCount === 0 ? 'PASS' : 'FAIL',
    title: 'Hole Perimeter Margin (Edge Guard)',
    detail:
      holeEdgeFailCount === 0
        ? `All ${holes.length} holes meet ≥ ${SAFETY_BOUNDS.min_edge_margin}mm perimeter clearance`
        : `${holeEdgeFailCount} hole edge clearances breached`,
    measured: `${holes.length} holes verified`,
    threshold: `≥ ${SAFETY_BOUNDS.min_edge_margin} mm clearance`,
  });

  // 5. Pocket Guardrails
  (spec.pockets || []).forEach((p, idx) => {
    if (
      !Number.isFinite(p.length) ||
      !Number.isFinite(p.width) ||
      !Number.isFinite(p.depth) ||
      p.length <= 0 ||
      p.width <= 0 ||
      p.depth <= 0
    ) {
      errors.push(`Pocket #${idx + 1} has invalid or non-positive geometry.`);
      return;
    }

    const halfL = p.length / 2;
    const halfW = p.width / 2;
    const xMin = p.x - halfL;
    const xMax = p.x + halfL;
    const yMin = p.y - halfW;
    const yMax = p.y + halfW;

    if (
      xMin < SAFETY_BOUNDS.min_edge_margin ||
      spec.length_mm - xMax < SAFETY_BOUNDS.min_edge_margin ||
      yMin < SAFETY_BOUNDS.min_edge_margin ||
      spec.width_mm - yMax < SAFETY_BOUNDS.min_edge_margin
    ) {
      errors.push(`Pocket #${idx + 1} encroaches closer than ${SAFETY_BOUNDS.min_edge_margin}mm to stock perimeter.`);
    }

    if (p.depth >= spec.thickness_mm) {
      errors.push(`Pocket #${idx + 1} depth (${p.depth}mm) breaches stock bottom plane (${spec.thickness_mm}mm).`);
    } else if (spec.thickness_mm - p.depth < 2.0) {
      warnings.push(
        `Pocket #${idx + 1} leaves less than 2.0mm bottom floor web (${(spec.thickness_mm - p.depth).toFixed(1)}mm remaining). Heavy floor deflection possible.`
      );
    }
  });

  // 6. Feeds & Speeds Bounds
  const strat = spec.machining_strategy;
  if (strat) {
    const maxAllowedFeed = SAFETY_BOUNDS.material_max_feeds[spec.material] || SAFETY_BOUNDS.max_feed_rate;
    if (!Number.isFinite(strat.feed_rate_mm_min) || strat.feed_rate_mm_min > SAFETY_BOUNDS.max_feed_rate) {
      errors.push(
        `Feed rate (${strat.feed_rate_mm_min} mm/min) exceeds machine maximum allowable limit of ${SAFETY_BOUNDS.max_feed_rate} mm/min.`
      );
      checks.push({
        id: 'feed_rate',
        category: 'FEED_SPEED',
        status: 'FAIL',
        title: 'CNC Cutting Feed Rate',
        detail: 'Exceeds deterministic safety threshold',
        measured: `${strat.feed_rate_mm_min} mm/min`,
        threshold: `≤ ${SAFETY_BOUNDS.max_feed_rate} mm/min`,
      });
    } else if (strat.feed_rate_mm_min < SAFETY_BOUNDS.min_feed_rate) {
      errors.push(
        `Feed rate (${strat.feed_rate_mm_min} mm/min) is below minimum safe cutting feed (${SAFETY_BOUNDS.min_feed_rate} mm/min), risking tool rubbing/heat buildup.`
      );
      checks.push({
        id: 'feed_rate',
        category: 'FEED_SPEED',
        status: 'FAIL',
        title: 'CNC Cutting Feed Rate',
        detail: 'Below minimum chip-load threshold',
        measured: `${strat.feed_rate_mm_min} mm/min`,
        threshold: `≥ ${SAFETY_BOUNDS.min_feed_rate} mm/min`,
      });
    } else if (strat.feed_rate_mm_min > maxAllowedFeed) {
      warnings.push(
        `Feed rate (${strat.feed_rate_mm_min} mm/min) exceeds conservative recommendation for ${spec.material} (${maxAllowedFeed} mm/min). Risk of cutter chipping.`
      );
      checks.push({
        id: 'feed_rate',
        category: 'FEED_SPEED',
        status: 'WARN',
        title: 'CNC Cutting Feed Rate',
        detail: `Higher than recommended for ${spec.material}`,
        measured: `${strat.feed_rate_mm_min} mm/min`,
        threshold: `≤ ${maxAllowedFeed} mm/min`,
      });
    } else {
      checks.push({
        id: 'feed_rate',
        category: 'FEED_SPEED',
        status: 'PASS',
        title: 'CNC Cutting Feed Rate',
        detail: `Safe cutting rate for ${spec.material}`,
        measured: `${strat.feed_rate_mm_min} mm/min`,
        threshold: `≤ ${maxAllowedFeed} mm/min`,
      });
    }

    if (!Number.isFinite(strat.spindle_speed_rpm) || strat.spindle_speed_rpm > SAFETY_BOUNDS.max_spindle_speed) {
      errors.push(
        `Spindle speed (${strat.spindle_speed_rpm} RPM) exceeds maximum spindle rating (${SAFETY_BOUNDS.max_spindle_speed} RPM).`
      );
      checks.push({
        id: 'spindle_rpm',
        category: 'FEED_SPEED',
        status: 'FAIL',
        title: 'Spindle RPM Limit',
        detail: 'Exceeds safe bearing velocity',
        measured: `${strat.spindle_speed_rpm} RPM`,
        threshold: `≤ ${SAFETY_BOUNDS.max_spindle_speed} RPM`,
      });
    } else if (strat.spindle_speed_rpm < SAFETY_BOUNDS.min_spindle_speed) {
      errors.push(
        `Spindle speed (${strat.spindle_speed_rpm} RPM) is below minimum stable spindle torque speed (${SAFETY_BOUNDS.min_spindle_speed} RPM).`
      );
      checks.push({
        id: 'spindle_rpm',
        category: 'FEED_SPEED',
        status: 'FAIL',
        title: 'Spindle RPM Limit',
        detail: 'Below minimum spindle cutting speed',
        measured: `${strat.spindle_speed_rpm} RPM`,
        threshold: `≥ ${SAFETY_BOUNDS.min_spindle_speed} RPM`,
      });
    } else {
      checks.push({
        id: 'spindle_rpm',
        category: 'FEED_SPEED',
        status: 'PASS',
        title: 'Spindle RPM Limit',
        detail: 'Within machine spindle continuous rating',
        measured: `${strat.spindle_speed_rpm} RPM`,
        threshold: `≤ ${SAFETY_BOUNDS.max_spindle_speed} RPM`,
      });
    }
  }

  return {
    isValid: errors.length === 0,
    errors,
    warnings,
    checks,
    timestamp: new Date().toISOString(),
  };
}
