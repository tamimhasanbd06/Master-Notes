# Master Notes

> GitHub/Vercel: this project includes `vercel.json` and `npm run build:vercel`. Notes remain in each browser’s local IndexedDB; no cloud database or account is required.

Master Notes is a private, local-first note-taking app built with React, TypeScript, Vinext/Vite, IndexedDB, and PWA technology. It does not require an account or a server. Notes, settings, drawings, and attachments remain inside the current browser profile unless you export them.

## Quick start on Windows

1. Install the current LTS version of Node.js.
2. Extract the project ZIP.
3. Double-click `START-MASTER-NOTES.cmd`.
4. Wait for the browser to open at `http://localhost:3010`.

You can also start it from PowerShell:

```powershell
npm install
npm run dev
```

The development server deliberately uses port `3010`, so it does not conflict with projects already using port `3000`.

## Production check

```powershell
npm run typecheck
npm run lint
npm test
```

`npm test` creates a production build and runs the application-shell and offline-resource tests.

## How to use

### Create and edit notes

- Select **New Note** to create a blank note.
- Use the arrow beside it to start from Meeting Notes, To-do List, Daily Journal, Project Plan, or other templates.
- A note saves automatically after you stop typing. **Saved locally** confirms that IndexedDB accepted the change.
- Use the editor toolbar for headings, bold, italic, underline, lists, quotes, code, links, highlighting, undo, and redo.
- Add checklist rows, images, local files, a drawing, labels, a color, or a reminder from the editor footer.
- Images may also be pasted into the editor or dropped onto the editor.

### Organize notes

- **Notes** shows active notes.
- **Pinned** collects important notes.
- **Reminders** shows notes with scheduled reminders.
- **Archive** keeps notes out of the main workspace without deleting them.
- **Trash** holds deleted notes until they are restored or permanently removed.
- Select a card's checkbox to activate bulk pin, archive, and trash actions.
- Drag one note card onto another to change their manual order.
- Create and remove labels in **Settings**, then apply labels inside the note editor.

### Find information

- The top search searches titles, content, checklist items, labels, and attachment names immediately.
- **Filter** narrows notes by type, color, or update date.
- **Sort** supports recently updated, recently created, oldest, alphabetical, and pinned-first order.
- Switch between grid and list layouts from the view buttons.

### Keyboard controls

| Action | Shortcut |
|---|---|
| Create note | `Ctrl + N` |
| Command palette | `Ctrl + K` |
| Focus search | `Ctrl + F` |
| Close open dialog | `Esc` |
| Trash selected notes | `Delete` |

On macOS, use `Command` in place of `Ctrl`.

### Backups, import, and export

Open **Settings → Storage**:

- **Complete backup** downloads a `.notes` file containing all notes, attachments, history, labels, and preferences.
- Export active notes as JSON, Markdown, TXT, HTML, or CSV.
- **Import / restore** supports three modes:
  - **Merge** updates matching note IDs and keeps everything else.
  - **Add** creates new IDs so imported notes become copies.
  - **Replace** removes current local data and restores the backup. The app asks for confirmation first.

Keep regular `.notes` backups. Clearing browser storage, using private browsing, uninstalling the browser profile, or some device-cleaning tools can remove IndexedDB data.

### Install as an app

Run a production build on HTTPS or localhost, then use the **Install Master Notes** button or open **Settings → About → Install Master Notes app**.

- **Windows / Linux:** use Chrome or Microsoft Edge and choose the Desktop app option.
- **Android:** use Chrome and choose the Mobile app option.
- **iPhone / iPad:** use Safari, tap Share, then **Add to Home Screen**.

The installer opens the browser's real installation prompt when supported and otherwise shows the correct platform instructions. The service worker pre-caches the rendered application shell, scripts, styles, icons, and manifest so the installed app can reopen offline.

### Linux quick start

Run `chmod +x START-MASTER-NOTES.sh` once, then start the project with `./START-MASTER-NOTES.sh`.

### Privacy

- There is no login, analytics SDK, cloud sync, or automatic upload.
- IndexedDB is the primary data store; `localStorage` is used only for the early theme preference.
- Attachments are stored as local data URLs and count against the browser's storage quota.
- Anyone who can use the same unlocked browser profile, including powerful browser extensions, may be able to access local data.

## Responsive design

The interface supports very narrow 200-pixel windows through large 2000-pixel displays. Desktop uses a collapsible sidebar, tablets use a slide-out drawer, and phones use a bottom navigation bar, floating create button, and full-screen editor.

## Project structure

- `app/MasterNotes.tsx` — complete application interface and behavior
- `app/db.ts` — IndexedDB database and settings layer
- `app/files.ts` — backup, import helpers, and file exports
- `app/types.ts` — data model
- `app/globals.css` — responsive visual system and themes
- `public/manifest.webmanifest` — installable PWA metadata
- `public/sw.js` — offline application-shell caching
- `tests/rendered-html.test.mjs` — production rendering and PWA resource checks

---

# মাস্টার নোটস — বাংলা নির্দেশিকা

Master Notes একটি ব্যক্তিগত, local-first নোট অ্যাপ। এটি ব্যবহার করতে কোনো account, login, backend বা cloud server লাগে না। আপনার note, setting, drawing এবং attachment বর্তমান browser profile-এর IndexedDB-তে থাকে।

## Windows-এ দ্রুত চালু করা

1. Node.js-এর বর্তমান LTS version install করুন।
2. Project ZIP extract করুন।
3. `START-MASTER-NOTES.cmd` file-এ double-click করুন।
4. Browser-এ `http://localhost:3010` খুলবে।

PowerShell থেকেও চালাতে পারেন:

```powershell
npm install
npm run dev
```

এই project port `3010` ব্যবহার করে, তাই port `3000` ব্যবহার করা অন্য project-এর সঙ্গে conflict হবে না।

## নোট ব্যবহার

- নতুন note-এর জন্য **New Note** চাপুন।
- পাশের arrow থেকে Meeting Notes, To-do List, Daily Journal, Project Plan ইত্যাদি template বেছে নিন।
- লেখা বন্ধ করার অল্প পরেই note auto-save হবে। **Saved locally** লেখা দেখালে save সফল হয়েছে।
- Toolbar থেকে heading, bold, italic, underline, list, quote, code, link, highlight, undo এবং redo ব্যবহার করুন।
- Editor-এর নিচ থেকে checklist, image, file, drawing, label, color ও reminder যোগ করুন।
- Image paste বা drag-and-drop করাও যায়।

## নোট সাজানো

- **Notes**: সব active note
- **Pinned**: গুরুত্বপূর্ণ pinned note
- **Reminders**: reminder দেওয়া note
- **Archive**: delete না করে main list থেকে সরানো note
- **Trash**: restore বা permanently delete করার আগ পর্যন্ত deleted note

Card-এর checkbox নির্বাচন করলে একসঙ্গে একাধিক note pin, archive বা trash করা যায়। এক card অন্য card-এর ওপর drag করলে order বদলায়। Label তৈরি বা remove করতে **Settings** খুলুন।

## Search, filter ও sort

Top search title, note content, checklist, label এবং attachment name খুঁজে দেয়। **Filter** দিয়ে type, color ও date নির্বাচন করুন। **Sort** থেকে recently updated, recently created, oldest, alphabetical বা pinned-first বেছে নিন। Grid এবং list view দুটিই আছে।

## Keyboard shortcut

| কাজ | Shortcut |
|---|---|
| নতুন note | `Ctrl + N` |
| Command palette | `Ctrl + K` |
| Search | `Ctrl + F` |
| Dialog বন্ধ | `Esc` |
| Selected note trash | `Delete` |

## Backup, import ও export

**Settings → Storage** খুলুন:

- **Complete backup** সব note, attachment, history, label ও preference-সহ `.notes` backup download করে।
- JSON, Markdown, TXT, HTML এবং CSV format-এ export করা যায়।
- Import-এর **Merge** mode সবচেয়ে নিরাপদ; একই ID update করে এবং অন্য data রাখে।
- **Add** imported note-কে নতুন copy হিসেবে যোগ করে।
- **Replace** বর্তমান local data মুছে backup restore করে; আগে confirmation দেখানো হয়।

নিয়মিত `.notes` backup রাখুন। Browser storage clear করলে, private window ব্যবহার করলে, browser profile delete করলে বা device-cleaner চালালে local data মুছে যেতে পারে।

## App হিসেবে install

Localhost অথবা HTTPS production version খুলে **Install Master Notes** চাপুন। Desktop option Windows/Linux-এর জন্য এবং Mobile option Android/iOS-এর জন্য। iPhone/iPad-এ Safari-এর Share menu থেকে **Add to Home Screen** নির্বাচন করুন। App shell, script, style, icon এবং manifest cache হওয়ার পর internet ছাড়াও app খোলা যায়।

## Privacy

- কোনো login, analytics, cloud sync বা automatic upload নেই।
- Main data IndexedDB-তে থাকে; দ্রুত theme দেখানোর জন্য শুধু theme preference `localStorage`-এ থাকে।
- Attachment browser storage quota ব্যবহার করে।
- একই unlocked browser profile ব্যবহার করতে পারে এমন ব্যক্তি বা শক্তিশালী browser extension local data access করতে পারে।

## Responsive design

UI 200-pixel ছোট window থেকে 2000-pixel বড় screen পর্যন্ত responsive। Desktop-এ collapsible sidebar, tablet-এ slide-out drawer এবং phone-এ bottom navigation, floating create button ও full-screen editor রয়েছে।
