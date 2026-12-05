import { PartSpec } from '../types/cad';

export interface PresetItem {
  id: string;
  name: string;
  category: string;
  description: string;
  rawPrompt: string;
  spec: PartSpec;
}

export const INDUSTRIAL_PRESETS: PresetItem[] = [
  {
    id: 'case-1-mounting-plate',
    name: 'Case 1: Standard Aluminum Mounting Plate with Pocket',
    category: 'CNC Milling / Fixturing',
    description: 'Aluminum 6061 billet mounting fixture (150x100x12mm) with central rectangular pocket and 4 M10 corner mounting bores with certified 15mm edge clearances.',
    rawPrompt: 'Aluminum 6061 mounting plate 150x100x12mm with 4 M10 corner holes (15mm inset) and a central pocket 60x40x5mm with 5mm corner fillets.',
    spec: {
      part_name: 'Aluminum_Mounting_Plate_RevB',
      material: 'Aluminum_6061',
      length_mm: 150,
      width_mm: 100,
      thickness_mm: 12,
      corner_fillet_mm: 6,
      chamfer_mm: 1.0,
      holes: [
        { id: 'h1', x: 15, y: 15, diameter: 10.5, depth: 12, type: 'thru', thread: 'M10 Clearance' },
        { id: 'h2', x: 135, y: 15, diameter: 10.5, depth: 12, type: 'thru', thread: 'M10 Clearance' },
        { id: 'h3', x: 135, y: 85, diameter: 10.5, depth: 12, type: 'thru', thread: 'M10 Clearance' },
        { id: 'h4', x: 15, y: 85, diameter: 10.5, depth: 12, type: 'thru', thread: 'M10 Clearance' },
      ],
      pockets: [
        {
          id: 'p1',
          x: 75,
          y: 50,
          length: 60,
          width: 40,
          depth: 5,
          corner_radius: 5,
          type: 'rectangular',
        },
      ],
      machining_strategy: {
        tool_diameter: 10.0,
        stepover_percent: 50,
        feed_rate_mm_min: 1200,
        plunge_rate_mm_min: 300,
        spindle_speed_rpm: 6500,
        coolant: true,
      },
      reasoning_summary: 'Optimized for high-speed machining in 6061-T6 aluminum. Edge margins of 15mm far exceed the 5mm safety boundary, preventing shear failure under clamping pressure. Pocket depth leaves 7mm of rigid bottom web.',
    },
  },
  {
    id: 'case-2-mold-core',
    name: 'Case 2: Injection Mould Core Insert with Cooling Passages',
    category: 'Mould Tooling / EDM',
    description: 'Tool Steel D2 hardened mold core (120x80x35mm) with dual transverse cooling channels, 4 precision ejector pin guide bores, and high-tolerance cavity relief.',
    rawPrompt: 'Tool Steel D2 injection mold core block 120x80x35mm with two ⌀8mm conformal cooling passages at Y=24mm and Y=56mm, 4 ejector pin holes ⌀6mm, and central core cavity 50x30x12mm.',
    spec: {
      part_name: 'Injection_Mould_Core_Insert_D2',
      material: 'Tool_Steel_D2',
      length_mm: 120,
      width_mm: 80,
      thickness_mm: 35,
      corner_fillet_mm: 3,
      chamfer_mm: 0.5,
      holes: [
        { id: 'ej1', x: 22, y: 22, diameter: 6.0, depth: 35, type: 'thru', thread: 'Ejector Pin H7' },
        { id: 'ej2', x: 98, y: 22, diameter: 6.0, depth: 35, type: 'thru', thread: 'Ejector Pin H7' },
        { id: 'ej3', x: 98, y: 58, diameter: 6.0, depth: 35, type: 'thru', thread: 'Ejector Pin H7' },
        { id: 'ej4', x: 22, y: 58, diameter: 6.0, depth: 35, type: 'thru', thread: 'Ejector Pin H7' },
      ],
      pockets: [
        {
          id: 'cavity_1',
          x: 60,
          y: 40,
          length: 50,
          width: 30,
          depth: 12,
          corner_radius: 4,
          type: 'rectangular',
        },
      ],
      cooling_channels: [
        { id: 'cc1', diameter: 8.0, y_offset: 24, inlet_x: 0, outlet_x: 120 },
        { id: 'cc2', diameter: 8.0, y_offset: 56, inlet_x: 0, outlet_x: 120 },
      ],
      machining_strategy: {
        tool_diameter: 8.0,
        stepover_percent: 35,
        feed_rate_mm_min: 550,
        plunge_rate_mm_min: 150,
        spindle_speed_rpm: 3400,
        coolant: true,
      },
      reasoning_summary: 'Tool Steel D2 requires low surface footage (SFM 75-100) and flood high-pressure coolant. Cooling channel layout ensures uniform thermal dissipation within 15mm of cavity wall while maintaining 23mm of bottom stock.',
    },
  },
  {
    id: 'case-3-brass-flange',
    name: 'Case 3: Brass Threaded Flange with Pitch Clearance',
    category: 'Turning / Flange Milling',
    description: 'Brass C360 free-machining circular adapter plate (110x110x15mm) with PCD bolt pattern (6x M8 holes), center pilot bore, and chamfered sealing face.',
    rawPrompt: 'Brass C360 flange plate 110x110x15mm with 60mm center bore through pocket, and 6 bolt circle holes ⌀8.5mm evenly distributed on a 90mm pitch circle.',
    spec: {
      part_name: 'Brass_Threaded_Flange_C360',
      material: 'Brass_C360',
      length_mm: 110,
      width_mm: 110,
      thickness_mm: 15,
      corner_fillet_mm: 8,
      chamfer_mm: 1.5,
      holes: [
        { id: 'pcd1', x: 55 + 40 * Math.cos(0), y: 55 + 40 * Math.sin(0), diameter: 8.5, depth: 15, type: 'thru', thread: 'M8 Pitch' },
        { id: 'pcd2', x: 55 + 40 * Math.cos(Math.PI / 3), y: 55 + 40 * Math.sin(Math.PI / 3), diameter: 8.5, depth: 15, type: 'thru', thread: 'M8 Pitch' },
        { id: 'pcd3', x: 55 + 40 * Math.cos(2 * Math.PI / 3), y: 55 + 40 * Math.sin(2 * Math.PI / 3), diameter: 8.5, depth: 15, type: 'thru', thread: 'M8 Pitch' },
        { id: 'pcd4', x: 55 + 40 * Math.cos(Math.PI), y: 55 + 40 * Math.sin(Math.PI), diameter: 8.5, depth: 15, type: 'thru', thread: 'M8 Pitch' },
        { id: 'pcd5', x: 55 + 40 * Math.cos(4 * Math.PI / 3), y: 55 + 40 * Math.sin(4 * Math.PI / 3), diameter: 8.5, depth: 15, type: 'thru', thread: 'M8 Pitch' },
        { id: 'pcd6', x: 55 + 40 * Math.cos(5 * Math.PI / 3), y: 55 + 40 * Math.sin(5 * Math.PI / 3), diameter: 8.5, depth: 15, type: 'thru', thread: 'M8 Pitch' },
      ],
      pockets: [
        {
          id: 'center_bore',
          x: 55,
          y: 55,
          length: 50,
          width: 50,
          depth: 8,
          corner_radius: 25,
          type: 'circular',
        },
      ],
      machining_strategy: {
        tool_diameter: 8.0,
        stepover_percent: 60,
        feed_rate_mm_min: 1500,
        plunge_rate_mm_min: 350,
        spindle_speed_rpm: 8000,
        coolant: true,
      },
      reasoning_summary: 'Free-cutting brass C360 produces discontinuous chips and allows aggressive feed rates up to 1500 mm/min. Pitch circle radius 40mm leaves 10.75mm clearance from outer 110mm square perimeter, satisfying guardrail criteria.',
    },
  },
  {
    id: 'case-4-guardrail-test',
    name: 'Safety Audit Test: Deliberate Margin Violation',
    category: 'Deterministic Guardrail Stress Test',
    description: 'Test workpiece with an intentionally misplaced hole (X=2mm from edge) to demonstrate immediate red-alert flagging and automatic file generation halt.',
    rawPrompt: 'Aluminum 6061 plate 100x80x10mm with dangerous hole placed at X=2mm, Y=2mm (violates 5mm margin).',
    spec: {
      part_name: 'Guardrail_Violation_Demo',
      material: 'Aluminum_6061',
      length_mm: 100,
      width_mm: 80,
      thickness_mm: 10,
      corner_fillet_mm: 2,
      chamfer_mm: 0.5,
      holes: [
        { id: 'bad_h1', x: 3.5, y: 3.5, diameter: 6.0, depth: 10, type: 'thru', thread: 'VIOLATION' },
        { id: 'ok_h2', x: 80, y: 60, diameter: 6.0, depth: 10, type: 'thru', thread: 'M6' },
      ],
      pockets: [],
      machining_strategy: {
        tool_diameter: 8.0,
        stepover_percent: 50,
        feed_rate_mm_min: 2200, // Deliberately exceeds 1800 limit
        plunge_rate_mm_min: 400,
        spindle_speed_rpm: 14000, // Deliberately exceeds 12000 limit
        coolant: true,
      },
      reasoning_summary: 'Benchmark part crafted to trigger three critical deterministic safety gates: edge clearance breach (<5mm), maximum feed rate breach (>1800mm/min), and spindle RPM overspeed.',
    },
  },
];
