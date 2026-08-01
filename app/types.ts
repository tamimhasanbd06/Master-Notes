export type NoteType = "text" | "checklist" | "drawing" | "image" | "mixed";
export type NoteColor = "default" | "red" | "orange" | "yellow" | "green" | "blue" | "purple" | "pink" | "gray";
export type ThemePreference = "light" | "dark" | "system";
export type ViewMode = "grid" | "list";
export type SortMode = "updated" | "created" | "oldest" | "alphabetical" | "pinned";

export type ChecklistItem = {
  id: string;
  text: string;
  completed: boolean;
};

export type LocalAttachment = {
  id: string;
  name: string;
  type: string;
  size: number;
  dataUrl: string;
};

export type NoteVersion = {
  id: string;
  title: string;
  content: string;
  checklist: ChecklistItem[];
  savedAt: number;
};

export type NoteRecord = {
  id: string;
  title: string;
  content: string;
  plainText: string;
  type: NoteType;
  color: NoteColor;
  pinned: boolean;
  archived: boolean;
  labels: string[];
  checklist: ChecklistItem[];
  attachments: LocalAttachment[];
  drawing?: string;
  reminder?: number;
  createdAt: number;
  updatedAt: number;
  deletedAt?: number;
  order: number;
  history: NoteVersion[];
};

export type MasterNotesBackup = {
  format: "master-notes-backup";
  version: 1;
  exportedAt: string;
  notes: NoteRecord[];
  labels: string[];
  settings: Record<string, unknown>;
};
