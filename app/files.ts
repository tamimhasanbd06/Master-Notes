import type { MasterNotesBackup, NoteRecord } from "./types";

export function downloadBlob(name: string, content: BlobPart, type: string) {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = name;
  anchor.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

const plain = (html: string) => {
  const element = document.createElement("div");
  element.innerHTML = html;
  return element.textContent || "";
};

export function exportNotes(notes: NoteRecord[], format: "json" | "markdown" | "txt" | "html" | "csv") {
  const stamp = new Date().toISOString().slice(0, 10);
  if (format === "json") {
    downloadBlob(`master-notes-${stamp}.json`, JSON.stringify(notes, null, 2), "application/json");
    return;
  }
  if (format === "markdown") {
    const body = notes.map(note => `# ${note.title || "Untitled"}\n\n${plain(note.content)}\n\n${note.checklist.map(item => `- [${item.completed ? "x" : " "}] ${item.text}`).join("\n")}`).join("\n\n---\n\n");
    downloadBlob(`master-notes-${stamp}.md`, body, "text/markdown");
    return;
  }
  if (format === "txt") {
    const body = notes.map(note => `${note.title || "Untitled"}\n${"=".repeat((note.title || "Untitled").length)}\n${plain(note.content)}\n${note.checklist.map(item => `${item.completed ? "[x]" : "[ ]"} ${item.text}`).join("\n")}`).join("\n\n");
    downloadBlob(`master-notes-${stamp}.txt`, body, "text/plain");
    return;
  }
  if (format === "html") {
    const body = `<!doctype html><meta charset="utf-8"><title>Master Notes Export</title><style>body{max-width:760px;margin:40px auto;font:16px/1.6 system-ui;padding:20px}article{border-bottom:1px solid #ddd;padding:20px 0}</style>${notes.map(note => `<article><h1>${escapeHtml(note.title || "Untitled")}</h1>${note.content}<ul>${note.checklist.map(item => `<li>${item.completed ? "☑" : "☐"} ${escapeHtml(item.text)}</li>`).join("")}</ul></article>`).join("")}`;
    downloadBlob(`master-notes-${stamp}.html`, body, "text/html");
    return;
  }
  const rows = [["Title", "Content", "Labels", "Created", "Updated"], ...notes.map(note => [note.title, plain(note.content), note.labels.join("; "), new Date(note.createdAt).toISOString(), new Date(note.updatedAt).toISOString()])];
  const csv = rows.map(row => row.map(value => `"${String(value).replaceAll('"', '""')}"`).join(",")).join("\n");
  downloadBlob(`master-notes-${stamp}.csv`, csv, "text/csv");
}

export function exportBackup(backup: MasterNotesBackup) {
  const stamp = new Date().toISOString().slice(0, 10);
  downloadBlob(`master-notes-backup-${stamp}.notes`, JSON.stringify(backup, null, 2), "application/json");
}

export function readFileAsText(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ""));
    reader.onerror = () => reject(reader.error || new Error("Unable to read the selected file."));
    reader.readAsText(file);
  });
}

export function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ""));
    reader.onerror = () => reject(reader.error || new Error("Unable to read the selected file."));
    reader.readAsDataURL(file);
  });
}

function escapeHtml(value: string) {
  return value.replace(/[&<>"']/g, character => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[character]!);
}
