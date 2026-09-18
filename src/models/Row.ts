export interface CellStyle {
  color?: string;
  backgroundColor?: string;
  fontWeight?: string;
}

export interface Row {
  id: string;
  originalIndex: number;
  cells: Record<string, string>;
  cellStyles?: Record<string, CellStyle>;
  visible: boolean;
  highlighted: boolean;
  highlightColor?: string;
  groupKey?: string;
}
