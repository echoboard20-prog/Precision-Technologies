export type MaterialType = 'Aluminum_6061' | 'Steel_1018' | 'Brass_C360' | 'Delrin' | 'Tool_Steel_D2';

export interface HoleSpec {
  id: string;
  x: number;
  y: number;
  diameter: number;
  depth: number;
  type: 'thru' | 'blind' | 'counterbore';
  thread?: string;
  counterbore_dia?: number;
  counterbore_depth?: number;
}

export interface PocketSpec {
  id: string;
  x: number; // center x
  y: number; // center y
  width: number;
  length: number;
  depth: number;
  corner_radius: number;
  type: 'rectangular' | 'circular';
}

export interface CoolingChannelSpec {
  id: string;
  diameter: number;
  y_offset: number;
  inlet_x: number;
  outlet_x: number;
}

export interface MachiningStrategy {
  tool_diameter: number;
  stepover_percent: number;
  feed_rate_mm_min: number;
  plunge_rate_mm_min: number;
  spindle_speed_rpm: number;
  coolant: boolean;
}

export interface PartSpec {
  part_name: string;
  material: MaterialType | (string & {});
  length_mm: number;
  width_mm: number;
  thickness_mm: number;
  corner_fillet_mm: number;
  chamfer_mm: number;
  holes: HoleSpec[];
  pocket?: PocketSpec | null;
  pockets?: PocketSpec[];
  cooling_channels?: CoolingChannelSpec[];
  machining_strategy: MachiningStrategy;
  reasoning_summary?: string;
}

export interface GuardrailCheck {
  id: string;
  category: 'DIMENSION' | 'MARGIN' | 'FEED_SPEED' | 'TOOLING' | 'SAFETY';
  status: 'PASS' | 'WARN' | 'FAIL';
  title: string;
  detail: string;
  measured: string;
  threshold: string;
}

export interface GuardrailResult {
  isValid: boolean;
  errors: string[];
  warnings: string[];
  checks: GuardrailCheck[];
  timestamp: string;
}

export interface GCodeOutput {
  code: string;
  lineCount: number;
  estimatedTimeSec: number;
  rapidDistanceMm: number;
  cutDistanceMm: number;
  toolList: string[];
}

export type PartJobStatus = 'GCODE_READY' | 'REJECTED';

