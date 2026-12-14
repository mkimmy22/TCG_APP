"use client";

import { useState } from "react";
import type { UserDataState } from "@/types/user-data";
import { createFolder, deleteFolder, folderNameTaken, MAX_FOLDERS, renameFolder } from "@/lib/user-data/mutations";
import { ctx, update } from "@/lib/user-data/store";
import { validateFolderName } from "@/lib/user-data/validation";
import { CheckIcon, CloseIcon, PlusIcon, TrashIcon } from "@/components/ui/icons";
import { buttonClass, inputClass } from "@/components/ui/styles";

function nameError(state: UserDataState, name: string, exceptId?: string): string | null {
  return validateFolderName(name) ?? (folderNameTaken(state, name, exceptId) ? "A folder with that name already exists" : null);
}

/** Create, rename and delete folders. Deleting keeps the cards (they become unfiled). */
export function FolderManager({ data }: { data: UserDataState }) {
  const [name, setName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [editing, setEditing] = useState<{ id: string; name: string; error: string | null } | null>(null);

  const counts = new Map<string, number>();
  for (const e of data.collection) if (e.folderId) counts.set(e.folderId, (counts.get(e.folderId) ?? 0) + e.quantity);

  function onCreate(e: React.FormEvent) {
    e.preventDefault();
    const err = nameError(data, name) ?? (data.folders.length >= MAX_FOLDERS ? `You can have up to ${MAX_FOLDERS} folders` : null);
    setError(err);
    if (err) return;
    update((s) => createFolder(s, ctx(), name).state);
    setName("");
  }

  function onRename(e: React.FormEvent) {
    e.preventDefault();
    if (!editing) return;
    const err = nameError(data, editing.name, editing.id);
    if (err) {
      setEditing({ ...editing, error: err });
      return;
    }
    update((s) => renameFolder(s, editing.id, editing.name));
    setEditing(null);
  }

  return (
    <div className="flex flex-col gap-4">
      <form onSubmit={onCreate} noValidate className="flex flex-col gap-1.5">
        <label htmlFor="new-folder" className="text-sm font-medium">
          New folder
        </label>
        <div className="flex gap-2">
          <input
            id="new-folder"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Binder 1, Graded, Trade stock"
            maxLength={40}
            aria-invalid={Boolean(error)}
            aria-describedby={error ? "new-folder-error" : undefined}
            className={inputClass}
          />
          <button type="submit" className={buttonClass("primary")}>
            <PlusIcon size={18} /> Add
          </button>
        </div>
        {error && (
          <p id="new-folder-error" className="text-sm text-loss">
            {error}
          </p>
        )}
      </form>

      {data.folders.length === 0 ? (
        <p className="text-sm text-muted">No folders yet. Cards without a folder show as “Unfiled”.</p>
      ) : (
        <ul className="divide-y divide-line rounded-lg border border-line">
          {data.folders.map((f) => (
            <li key={f.id} className="flex items-center gap-2 px-3 py-2">
              {editing?.id === f.id ? (
                <form onSubmit={onRename} noValidate className="flex flex-1 flex-col gap-1">
                  <div className="flex items-center gap-1">
                    <label htmlFor={`rename-${f.id}`} className="sr-only">
                      Folder name
                    </label>
                    <input
                      id={`rename-${f.id}`}
                      value={editing.name}
                      onChange={(e) => setEditing({ ...editing, name: e.target.value, error: null })}
                      maxLength={40}
                      autoFocus
                      aria-invalid={Boolean(editing.error)}
                      className={`${inputClass} h-10`}
                    />
                    <button type="submit" aria-label="Save name" className="flex size-10 shrink-0 items-center justify-center rounded-lg text-gain hover:bg-surface-2">
                      <CheckIcon size={18} />
                    </button>
                    <button type="button" aria-label="Cancel rename" onClick={() => setEditing(null)} className="flex size-10 shrink-0 items-center justify-center rounded-lg text-muted hover:bg-surface-2">
                      <CloseIcon size={18} />
                    </button>
                  </div>
                  {editing.error && <p className="text-sm text-loss">{editing.error}</p>}
                </form>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() => setEditing({ id: f.id, name: f.name, error: null })}
                    className="flex min-h-10 min-w-0 flex-1 items-center gap-2 rounded-lg text-left text-sm hover:text-accent"
                    aria-label={`Rename ${f.name}`}
                  >
                    <span className="truncate font-medium">{f.name}</span>
                    <span className="shrink-0 text-xs text-muted">{counts.get(f.id) ?? 0} cards</span>
                  </button>
                  <button
                    type="button"
                    aria-label={`Delete folder ${f.name}`}
                    onClick={() => {
                      const n = counts.get(f.id) ?? 0;
                      if (n === 0 || window.confirm(`Delete “${f.name}”? Its ${n} card(s) stay in your collection as unfiled.`)) {
                        update((s) => deleteFolder(s, f.id));
                      }
                    }}
                    className="flex size-10 shrink-0 items-center justify-center rounded-lg text-muted hover:bg-surface-2 hover:text-loss"
                  >
                    <TrashIcon size={16} />
                  </button>
                </>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
