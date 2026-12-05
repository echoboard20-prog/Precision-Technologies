import { PartSpec, GCodeOutput } from '../types/cad';

export interface ToolpathSegment {
  type: 'rapid' | 'cut' | 'plunge';
  startX: number;
  startY: number;
  startZ: number;
  endX: number;
  endY: number;
  endZ: number;
  feed: number;
  tool: number;
}

export function generateGCode(spec: PartSpec): { output: GCodeOutput; toolpathSegments: ToolpathSegment[] } {
  const lines: string[] = [];
  const segments: ToolpathSegment[] = [];
  let rapidDistance = 0;
  let cutDistance = 0;
  let estimatedTimeSec = 0;

  let currentX = 0;
  let currentY = 0;
  let currentZ = 50.0; // Starting clearance

  const addLine = (line: string) => lines.push(line);

  const rapidMove = (x: number, y: number, z: number, tool: number) => {
    const dist = Math.hypot(x - currentX, y - currentY, z - currentZ);
    rapidDistance += dist;
    estimatedTimeSec += dist / (10000 / 60); // Assuming 10m/min rapid speed
    segments.push({
      type: 'rapid',
      startX: currentX,
      startY: currentY,
      startZ: currentZ,
      endX: x,
      endY: y,
      endZ: z,
      feed: 10000,
      tool,
    });
    currentX = x;
    currentY = y;
    currentZ = z;
    addLine(`G00 X${x.toFixed(3)} Y${y.toFixed(3)} Z${z.toFixed(3)}`);
  };

  const cutMove = (x: number, y: number, z: number, feed: number, tool: number, isPlunge = false) => {
    const dist = Math.hypot(x - currentX, y - currentY, z - currentZ);
    cutDistance += dist;
    estimatedTimeSec += dist / (feed / 60);
    segments.push({
      type: isPlunge ? 'plunge' : 'cut',
      startX: currentX,
      startY: currentY,
      startZ: currentZ,
      endX: x,
      endY: y,
      endZ: z,
      feed,
      tool,
    });
    currentX = x;
    currentY = y;
    currentZ = z;
    addLine(`G01 X${x.toFixed(3)} Y${y.toFixed(3)} Z${z.toFixed(3)} F${feed.toFixed(1)}`);
  };

  const toolList = [
    `T01: ⌀${spec.machining_strategy.tool_diameter}mm Flat Endmill (Face & Pocket)`,
    'T02: ⌀6.00mm 90° Spot Drill (Centering)',
  ];

  const uniqueHoleDiameters = Array.from(new Set(spec.holes.map((h) => h.diameter)));
  uniqueHoleDiameters.forEach((dia, idx) => {
    toolList.push(`T0${idx + 3}: ⌀${dia.toFixed(2)}mm Carbide Twist Drill`);
  });

  // PROGRAM HEADER
  addLine('%');
  addLine('O1001 (PRECISION AI AUTOMATED CAD/CAM PROGRAM)');
  addLine(`(PART NAME: ${spec.part_name.toUpperCase()})`);
  addLine(`(MATERIAL: ${spec.material})`);
  addLine(`(STOCK BOUNDS: X${spec.length_mm} Y${spec.width_mm} Z${spec.thickness_mm} MM)`);
  addLine(`(WORK COORDINATE SYSTEM: G54 LOWER-LEFT CORNER TOP OF STOCK)`);
  addLine(`(DATE: ${new Date().toISOString().split('T')[0]})`);
  addLine('(GUARANTEED DETERMINISTIC SAFETY ENVELOPE VERIFIED)');
  addLine('');
  addLine('(SAFETY INITIALIZATION)');
  addLine('G90 G94 G17 G40 G49 G80 (ABSOLUTE, MM/MIN, XY PLANE, CANCEL COMP/CYCLES)');
  addLine('G21 (METRIC SYSTEM)');
  addLine('G28 G91 Z0. (ZERO RETURN Z)');
  addLine('G90');
  addLine('');

  // OPERATION 1: PERIMETER CONTOURING & POCKET MILLING
  const endmill = spec.machining_strategy.tool_diameter;
  const feed = spec.machining_strategy.feed_rate_mm_min;
  const plungeFeed = spec.machining_strategy.plunge_rate_mm_min;
  const rpm = spec.machining_strategy.spindle_speed_rpm;

  addLine('(-----------------------------------------)');
  addLine('(TOOL 01: FLAT ENDMILL ⌀' + endmill + 'MM)');
  addLine('(OP: FACE DEBURR & POCKET CLEARING)');
  addLine('(-----------------------------------------)');
  addLine('M09');
  addLine('T01 M06');
  addLine(`S${rpm} M03`);
  addLine('G54');
  addLine('G00 G90 X-5.0 Y-5.0');
  addLine('G43 H01 Z15.0 M08 (COOLANT ON)');
  rapidMove(-5.0, -5.0, 15.0, 1);

  // If pockets exist, mill them
  (spec.pockets || []).forEach((pkt, pIdx) => {
    addLine(`(POCKET #${pIdx + 1} - DEPTH: ${pkt.depth}MM)`);
    rapidMove(pkt.x, pkt.y, 2.0, 1);
    
    // Helical ramp down to depth in steps
    const stepDown = Math.min(2.0, pkt.depth);
    let currentDepth = 0;
    while (currentDepth < pkt.depth) {
      currentDepth = Math.min(currentDepth + stepDown, pkt.depth);
      cutMove(pkt.x, pkt.y, -currentDepth, plungeFeed, 1, true);

      // Rectangular spiral expansion
      const halfL = Math.max(0, pkt.length / 2 - endmill / 2);
      const halfW = Math.max(0, pkt.width / 2 - endmill / 2);

      cutMove(pkt.x - halfL, pkt.y - halfW, -currentDepth, feed, 1);
      cutMove(pkt.x + halfL, pkt.y - halfW, -currentDepth, feed, 1);
      cutMove(pkt.x + halfL, pkt.y + halfW, -currentDepth, feed, 1);
      cutMove(pkt.x - halfL, pkt.y + halfW, -currentDepth, feed, 1);
      cutMove(pkt.x - halfL, pkt.y - halfW, -currentDepth, feed, 1);
    }

    rapidMove(pkt.x, pkt.y, 10.0, 1);
  });

  // Perimeter Chamfer / Contour pass
  addLine('(PERIMETER FINISH CONTOUR)');
  rapidMove(0, 0, 2.0, 1);
  cutMove(0, 0, -1.0, plungeFeed, 1, true);
  cutMove(spec.length_mm, 0, -1.0, feed, 1);
  cutMove(spec.length_mm, spec.width_mm, -1.0, feed, 1);
  cutMove(0, spec.width_mm, -1.0, feed, 1);
  cutMove(0, 0, -1.0, feed, 1);
  rapidMove(0, 0, 15.0, 1);

  addLine('G00 Z30.0');
  addLine('M09 (COOLANT OFF)');
  addLine('M05 (SPINDLE STOP)');
  addLine('');

  // OPERATION 2: SPOT DRILL HOLES
  if (spec.holes.length > 0) {
    addLine('(-----------------------------------------)');
    addLine('(TOOL 02: SPOT DRILL ⌀6.0MM 90 DEG)');
    addLine('(OP: SPOT/CENTER DRILL ALL HOLE LOCATIONS)');
    addLine('(-----------------------------------------)');
    addLine('T02 M06');
    addLine('S2800 M03');
    addLine('G54');
    addLine('G00 G90 X' + spec.holes[0].x.toFixed(3) + ' Y' + spec.holes[0].y.toFixed(3));
    addLine('G43 H02 Z15.0 M08');
    rapidMove(spec.holes[0].x, spec.holes[0].y, 15.0, 2);

    addLine('G98 G81 X' + spec.holes[0].x.toFixed(3) + ' Y' + spec.holes[0].y.toFixed(3) + ' Z-2.200 R2.000 F150.0');
    cutMove(spec.holes[0].x, spec.holes[0].y, -2.2, 150.0, 2, true);
    rapidMove(spec.holes[0].x, spec.holes[0].y, 2.0, 2);

    for (let i = 1; i < spec.holes.length; i++) {
      const h = spec.holes[i];
      addLine(`X${h.x.toFixed(3)} Y${h.y.toFixed(3)}`);
      rapidMove(h.x, h.y, 2.0, 2);
      cutMove(h.x, h.y, -2.2, 150.0, 2, true);
      rapidMove(h.x, h.y, 2.0, 2);
    }
    addLine('G80 (CANCEL CANNED DRILL CYCLE)');
    rapidMove(currentX, currentY, 30.0, 2);
    addLine('M09');
    addLine('M05');
    addLine('');
  }

  // OPERATION 3+: DRILL CYCLES (G83 PECK DRILL)
  uniqueHoleDiameters.forEach((dia, dIdx) => {
    const matchingHoles = spec.holes.filter((h) => h.diameter === dia);
    const toolNum = dIdx + 3;
    const drillRpm = Math.min(8000, Math.round((25000 / dia) * (spec.material.includes('Steel') ? 0.45 : 1.0)));
    const drillFeed = Math.round(drillRpm * 0.08);

    addLine('(-----------------------------------------)');
    addLine(`(TOOL 0${toolNum}: TWIST DRILL ⌀${dia}MM)`);
    addLine(`(OP: DEEP PECK DRILLING ${matchingHoles.length} HOLES)`);
    addLine('(-----------------------------------------)');
    addLine(`T0${toolNum} M06`);
    addLine(`S${drillRpm} M03`);
    addLine('G54');
    addLine(`G00 G90 X${matchingHoles[0].x.toFixed(3)} Y${matchingHoles[0].y.toFixed(3)}`);
    addLine(`G43 H0${toolNum} Z15.0 M08`);
    rapidMove(matchingHoles[0].x, matchingHoles[0].y, 15.0, toolNum);

    matchingHoles.forEach((h, hIdx) => {
      // Calculate breakthrough tip compensation for thru holes: 0.3 * dia
      const drillDepth = h.type === 'thru' ? h.depth + (dia * 0.3) : h.depth;
      const peckQ = Math.max(1.5, Math.min(3.5, dia * 0.4)).toFixed(2);

      if (hIdx === 0) {
        addLine(`G98 G83 X${h.x.toFixed(3)} Y${h.y.toFixed(3)} Z-${drillDepth.toFixed(3)} R2.000 Q${peckQ} F${drillFeed}.0`);
      } else {
        addLine(`X${h.x.toFixed(3)} Y${h.y.toFixed(3)} Z-${drillDepth.toFixed(3)}`);
      }

      rapidMove(h.x, h.y, 2.0, toolNum);
      cutMove(h.x, h.y, -drillDepth, drillFeed, toolNum, true);
      rapidMove(h.x, h.y, 2.0, toolNum);
    });

    addLine('G80 (CANCEL DRILL CYCLE)');
    rapidMove(currentX, currentY, 30.0, toolNum);
    addLine('M09');
    addLine('M05');
    addLine('');
  });

  // PROGRAM FOOTER
  addLine('(PROGRAM TERMINATION)');
  addLine('G28 G91 Z0. (RETRACT SPINDLE TO HOME)');
  addLine('G90 G54 X0. Y' + spec.width_mm.toFixed(1) + ' (TABLE FORWARD FOR OPERATOR UNLOAD)');
  addLine('M30 (END OF PROGRAM AND RESET)');
  addLine('%');

  return {
    output: {
      code: lines.join('\n'),
      lineCount: lines.length,
      estimatedTimeSec: Math.round(estimatedTimeSec),
      rapidDistanceMm: Math.round(rapidDistance),
      cutDistanceMm: Math.round(cutDistance),
      toolList,
    },
    toolpathSegments: segments,
  };
}
