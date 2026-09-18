export type ColumnType = "string" | "number" | "date" | "boolean";

export interface Column {
  id: string;
  name: string;
  index: number;
  width?: string;
  align?: "left" | "right" | "center";
  tooltip?: boolean;
  visible: boolean;
  removed: boolean;
  frozen?: boolean;
  headerBackgroundColor?: string;
  headerTextColor?: string;
  headerBold?: boolean;
  dataCellBackgroundColor?: string;
  type: ColumnType;
}
