'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { CompanyNote, NoteColorKey } from '@/app/api/company-admin/notes/route';

const NOTE_COLORS: Record<NoteColorKey, { bg: string; border: string; dot: string; label: string }> = {
  default: { bg: '#ffffff', border: '#e2e8f0', dot: '#ffffff', label: 'White' },
  mint: { bg: '#ecfdf5', border: '#a7f3d0', dot: '#34d399', label: 'Mint' },
  sky: { bg: '#f0f9ff', border: '#bae6fd', dot: '#38bdf8', label: 'Sky' },
  amber: { bg: '#fffbeb', border: '#fde68a', dot: '#fbbf24', label: 'Amber' },
  rose: { bg: '#fff1f2', border: '#fecdd3', dot: '#fb7185', label: 'Rose' },
  lavender: { bg: '#f5f3ff', border: '#ddd6fe', dot: '#a78bfa', label: 'Lavender' },
};

const COLOR_KEYS: NoteColorKey[] = ['default', 'mint', 'sky', 'amber', 'rose', 'lavender'];

interface ToolbarProps {
  editorRef: React.RefObject<HTMLDivElement | null>;
}

function RichToolbar({ editorRef }: ToolbarProps) {
  const runCmd = (cmd: string, value?: string) => {
    editorRef.current?.focus();
    document.execCommand(cmd, false, value);
  };

  const btnStyle: React.CSSProperties = {
    padding: '4px 8px',
    borderRadius: '6px',
    border: '1px solid #e2e8f0',
    backgroundColor: '#ffffff',
    color: '#334155',
    fontSize: '0.76rem',
    fontWeight: 700,
    cursor: 'pointer',
    lineHeight: 1.2,
  };

  return (
    <div
      style={{
        display: 'flex',
        flexWrap: 'wrap',
        alignItems: 'center',
        gap: '4px',
        padding: '0.45rem 0.6rem',
        borderRadius: '10px',
        backgroundColor: 'rgba(248, 250, 252, 0.9)',
        border: '1px solid #e2e8f0',
      }}
    >
      <button type="button" title="Heading 1" style={btnStyle} onMouseDown={(e) => { e.preventDefault(); runCmd('formatBlock', 'H1'); }}>H1</button>
      <button type="button" title="Heading 2" style={btnStyle} onMouseDown={(e) => { e.preventDefault(); runCmd('formatBlock', 'H2'); }}>H2</button>
      <button type="button" title="Normal Text" style={btnStyle} onMouseDown={(e) => { e.preventDefault(); runCmd('formatBlock', 'P'); }}>Text</button>
      <span style={{ width: '1px', height: '18px', backgroundColor: '#cbd5e1', margin: '0 2px' }} />
      <button type="button" title="Bold" style={btnStyle} onMouseDown={(e) => { e.preventDefault(); runCmd('bold'); }}><strong>B</strong></button>
      <button type="button" title="Italic" style={btnStyle} onMouseDown={(e) => { e.preventDefault(); runCmd('italic'); }}><em>I</em></button>
      <button type="button" title="Underline" style={btnStyle} onMouseDown={(e) => { e.preventDefault(); runCmd('underline'); }}><u>U</u></button>
      <button type="button" title="Strikethrough" style={btnStyle} onMouseDown={(e) => { e.preventDefault(); runCmd('strikeThrough'); }}><s>S</s></button>
      <span style={{ width: '1px', height: '18px', backgroundColor: '#cbd5e1', margin: '0 2px' }} />
      <button type="button" title="Bullet List" style={btnStyle} onMouseDown={(e) => { e.preventDefault(); runCmd('insertUnorderedList'); }}>• List</button>
      <button type="button" title="Numbered List" style={btnStyle} onMouseDown={(e) => { e.preventDefault(); runCmd('insertOrderedList'); }}>1. List</button>
      <button type="button" title="Quote" style={btnStyle} onMouseDown={(e) => { e.preventDefault(); runCmd('formatBlock', 'BLOCKQUOTE'); }}>❝ Quote</button>
      <button type="button" title="Clear Formatting" style={{ ...btnStyle, color: '#64748b' }} onMouseDown={(e) => { e.preventDefault(); runCmd('removeFormat'); }}>Clear</button>
    </div>
  );
}

export default function NotesClient({ companyName }: { companyName: string }) {
  const [notes, setNotes] = useState<CompanyNote[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [saving, setSaving] = useState(false);

  // Composer / Modal state
  const [editorOpen, setEditorOpen] = useState(false);
  const [editingNote, setEditingNote] = useState<CompanyNote | null>(null);
  const [title, setTitle] = useState('');
  const [color, setColor] = useState<NoteColorKey>('default');
  const [pinned, setPinned] = useState(false);
  const editorRef = useRef<HTMLDivElement | null>(null);

  const loadNotes = useCallback(async () => {
    try {
      const res = await fetch('/api/company-admin/notes', { cache: 'no-store' });
      if (!res.ok) return;
      const data = (await res.json()) as { notes?: CompanyNote[] };
      if (Array.isArray(data.notes)) setNotes(data.notes);
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadNotes();
  }, [loadNotes]);

  const openNewNote = () => {
    setEditingNote(null);
    setTitle('');
    setColor('default');
    setPinned(false);
    setEditorOpen(true);
    setTimeout(() => {
      if (editorRef.current) editorRef.current.innerHTML = '';
    }, 10);
  };

  const openEditNote = (note: CompanyNote) => {
    setEditingNote(note);
    setTitle(note.title);
    setColor(note.color || 'default');
    setPinned(note.pinned);
    setEditorOpen(true);
    setTimeout(() => {
      if (editorRef.current) editorRef.current.innerHTML = note.contentHtml || '';
    }, 10);
  };

  const handleSave = async () => {
    if (saving) return;
    const contentHtml = editorRef.current?.innerHTML || '';
    if (!title.trim() && !contentHtml.replace(/<[^>]*>/g, '').trim()) {
      setEditorOpen(false);
      return;
    }

    setSaving(true);
    try {
      const res = await fetch('/api/company-admin/notes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: editingNote ? 'update' : 'create',
          id: editingNote?.id,
          title,
          contentHtml,
          color,
          pinned,
        }),
      });
      const data = (await res.json()) as { ok?: boolean; notes?: CompanyNote[] };
      if (res.ok && data.ok && Array.isArray(data.notes)) {
        setNotes(data.notes);
        setEditorOpen(false);
      }
    } finally {
      setSaving(false);
    }
  };

  const handleTogglePin = async (note: CompanyNote, e: React.MouseEvent) => {
    e.stopPropagation();
    const res = await fetch('/api/company-admin/notes', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'toggle-pin', id: note.id }),
    });
    const data = (await res.json()) as { ok?: boolean; notes?: CompanyNote[] };
    if (res.ok && data.ok && Array.isArray(data.notes)) {
      setNotes(data.notes);
    }
  };

  const handleDelete = async (note: CompanyNote, e: React.MouseEvent) => {
    e.stopPropagation();
    if (!window.confirm(`Delete note "${note.title}"?`)) return;
    const res = await fetch('/api/company-admin/notes', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'delete', id: note.id }),
    });
    const data = (await res.json()) as { ok?: boolean; notes?: CompanyNote[] };
    if (res.ok && data.ok && Array.isArray(data.notes)) {
      setNotes(data.notes);
      if (editingNote?.id === note.id) setEditorOpen(false);
    }
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return notes;
    return notes.filter((n) => {
      const plain = n.contentHtml.replace(/<[^>]*>/g, ' ').toLowerCase();
      return n.title.toLowerCase().includes(q) || plain.includes(q);
    });
  }, [notes, search]);

  const pinnedNotes = filtered.filter((n) => n.pinned);
  const otherNotes = filtered.filter((n) => !n.pinned);

  const renderCard = (note: CompanyNote) => {
    const theme = NOTE_COLORS[note.color] || NOTE_COLORS.default;
    return (
      <div
        key={note.id}
        onClick={() => openEditNote(note)}
        style={{
          backgroundColor: theme.bg,
          border: `1px solid ${theme.border}`,
          borderRadius: '14px',
          padding: '1rem 1.1rem',
          cursor: 'pointer',
          display: 'flex',
          flexDirection: 'column',
          gap: '0.55rem',
          boxShadow: '0 1px 3px rgba(15, 23, 42, 0.04)',
          transition: 'transform 0.15s ease, box-shadow 0.15s ease',
        }}
        onMouseEnter={(e) => {
          e.currentTarget.style.transform = 'translateY(-2px)';
          e.currentTarget.style.boxShadow = '0 8px 20px rgba(15, 23, 42, 0.08)';
        }}
        onMouseLeave={(e) => {
          e.currentTarget.style.transform = 'none';
          e.currentTarget.style.boxShadow = '0 1px 3px rgba(15, 23, 42, 0.04)';
        }}
      >
        <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '0.5rem' }}>
          <h3 style={{ margin: 0, fontSize: '0.98rem', fontWeight: 800, color: '#0f172a', lineHeight: 1.3 }}>
            {note.title}
          </h3>
          <div style={{ display: 'flex', alignItems: 'center', gap: '4px', flexShrink: 0 }}>
            <button
              type="button"
              title={note.pinned ? 'Unpin' : 'Pin note'}
              onClick={(e) => void handleTogglePin(note, e)}
              style={{
                border: 'none',
                background: note.pinned ? 'rgba(20, 178, 104, 0.14)' : 'transparent',
                color: note.pinned ? '#059669' : '#64748b',
                borderRadius: '6px',
                padding: '3px 6px',
                fontSize: '0.75rem',
                cursor: 'pointer',
              }}
            >
              📌
            </button>
            <button
              type="button"
              title="Delete note"
              onClick={(e) => void handleDelete(note, e)}
              style={{
                border: 'none',
                background: 'transparent',
                color: '#dc2626',
                borderRadius: '6px',
                padding: '3px 6px',
                fontSize: '0.75rem',
                cursor: 'pointer',
              }}
            >
              🗑️
            </button>
          </div>
        </div>

        <div
          className="tmc-note-content"
          style={{
            fontSize: '0.84rem',
            color: '#334155',
            lineHeight: 1.55,
            maxHeight: '210px',
            overflow: 'hidden',
            wordBreak: 'break-word',
          }}
          dangerouslySetInnerHTML={{ __html: note.contentHtml }}
        />

        <div style={{ fontSize: '0.72rem', color: '#64748b', marginTop: 'auto', paddingTop: '0.35rem' }}>
          Updated {new Date(note.updatedAt).toLocaleDateString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}
        </div>
      </div>
    );
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.35rem' }}>
      <style
        dangerouslySetInnerHTML={{
          __html: `
            .tmc-note-content h1 { font-size: 1.25rem; font-weight: 800; margin: 0.35rem 0; color: #0f172a; }
            .tmc-note-content h2 { font-size: 1.05rem; font-weight: 700; margin: 0.3rem 0; color: #0f172a; }
            .tmc-note-content p { margin: 0.25rem 0; }
            .tmc-note-content ul { list-style-type: disc; padding-left: 1.35rem; margin: 0.3rem 0; }
            .tmc-note-content ol { list-style-type: decimal; padding-left: 1.35rem; margin: 0.3rem 0; }
            .tmc-note-content blockquote { border-left: 3px solid #14b268; padding-left: 0.75rem; margin: 0.4rem 0; color: #475569; font-style: italic; }
            .tmc-editor-box:empty::before { content: attr(data-placeholder); color: #94a3b8; pointer-events: none; }
          `,
        }}
      />

      {/* Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem' }}>
        <div>
          <h1 style={{ fontSize: '1.5rem', fontWeight: 800, color: '#0f172a', margin: 0, letterSpacing: '-0.02em' }}>
            Company Notes
          </h1>
          <p style={{ color: '#64748b', margin: '0.25rem 0 0', fontSize: '0.875rem' }}>
            Private notepad for {companyName} — meeting notes, checklists, SOPs &amp; reminders
          </p>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', flexWrap: 'wrap' }}>
          <input
            type="text"
            placeholder="Search notes..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            style={{
              padding: '0.52rem 0.85rem',
              borderRadius: '10px',
              border: '1px solid #cbd5e1',
              backgroundColor: '#ffffff',
              fontSize: '0.84rem',
              color: '#0f172a',
              minWidth: '210px',
            }}
          />
          <button
            type="button"
            onClick={openNewNote}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.4rem',
              padding: '0.55rem 1.05rem',
              borderRadius: '10px',
              border: 'none',
              backgroundColor: '#14b268',
              color: '#ffffff',
              fontSize: '0.84rem',
              fontWeight: 700,
              cursor: 'pointer',
            }}
          >
            <span>+ New Note</span>
          </button>
        </div>
      </div>

      {/* Quick Take-a-Note Bar (Google Keep style) */}
      <div
        onClick={openNewNote}
        style={{
          maxWidth: '620px',
          width: '100%',
          margin: '0 auto',
          padding: '0.85rem 1.15rem',
          borderRadius: '14px',
          backgroundColor: '#ffffff',
          border: '1px solid #e2e8f0',
          boxShadow: '0 2px 8px rgba(15, 23, 42, 0.05)',
          color: '#64748b',
          fontSize: '0.9rem',
          fontWeight: 500,
          cursor: 'text',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
        }}
      >
        <span>Take a note... (Headings, bullet points, numbered lists)</span>
        <span style={{ fontSize: '0.78rem', fontWeight: 700, color: '#14b268' }}>+ Write</span>
      </div>

      {loading ? (
        <div style={{ textAlign: 'center', padding: '3rem', color: '#64748b' }}>Loading notes...</div>
      ) : filtered.length === 0 ? (
        <div
          style={{
            backgroundColor: '#ffffff',
            border: '1px solid #e2e8f0',
            borderRadius: '16px',
            padding: '3.5rem 1.5rem',
            textAlign: 'center',
            color: '#64748b',
          }}
        >
          <div style={{ fontSize: '2.2rem', marginBottom: '0.5rem' }}>📝</div>
          <div style={{ fontSize: '1.05rem', fontWeight: 700, color: '#0f172a' }}>
            {search ? 'No matching notes found' : 'No notes yet'}
          </div>
          <div style={{ fontSize: '0.84rem', marginTop: '4px' }}>
            Click &ldquo;+ New Note&rdquo; to jot down team tasks, meeting summaries, or company reminders.
          </div>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
          {pinnedNotes.length > 0 && (
            <div>
              <div style={{ fontSize: '0.74rem', fontWeight: 800, color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: '0.65rem' }}>
                Pinned
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 270px), 1fr))', gap: '1rem' }}>
                {pinnedNotes.map(renderCard)}
              </div>
            </div>
          )}

          {otherNotes.length > 0 && (
            <div>
              {pinnedNotes.length > 0 && (
                <div style={{ fontSize: '0.74rem', fontWeight: 800, color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: '0.65rem' }}>
                  Others
                </div>
              )}
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 270px), 1fr))', gap: '1rem' }}>
                {otherNotes.map(renderCard)}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Rich Note Editor Modal */}
      {editorOpen && (
        <div
          onClick={() => void handleSave()}
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 1000,
            backgroundColor: 'rgba(15, 23, 42, 0.55)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '1rem',
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              width: '100%',
              maxWidth: '640px',
              backgroundColor: NOTE_COLORS[color].bg,
              border: `1px solid ${NOTE_COLORS[color].border}`,
              borderRadius: '18px',
              padding: '1.25rem 1.35rem',
              boxShadow: '0 24px 60px rgba(15, 23, 42, 0.3)',
              display: 'flex',
              flexDirection: 'column',
              gap: '0.85rem',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <input
                type="text"
                placeholder="Note title..."
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                style={{
                  flex: 1,
                  border: 'none',
                  outline: 'none',
                  background: 'transparent',
                  fontSize: '1.18rem',
                  fontWeight: 800,
                  color: '#0f172a',
                }}
              />
              <button
                type="button"
                title={pinned ? 'Unpin note' : 'Pin note'}
                onClick={() => setPinned((p) => !p)}
                style={{
                  border: '1px solid #cbd5e1',
                  backgroundColor: pinned ? '#ecfdf5' : '#ffffff',
                  color: pinned ? '#059669' : '#64748b',
                  borderRadius: '8px',
                  padding: '4px 10px',
                  fontSize: '0.78rem',
                  fontWeight: 700,
                  cursor: 'pointer',
                }}
              >
                {pinned ? '📌 Pinned' : '📌 Pin'}
              </button>
            </div>

            <RichToolbar editorRef={editorRef} />

            <div
              ref={editorRef}
              contentEditable
              suppressContentEditableWarning
              data-placeholder="Write your note here... Use the toolbar above for headings, bold, bullet points, or numbered lists."
              className="tmc-note-content tmc-editor-box"
              style={{
                minHeight: '220px',
                maxHeight: '50vh',
                overflowY: 'auto',
                padding: '0.75rem 0.85rem',
                borderRadius: '10px',
                border: '1px solid rgba(148, 163, 184, 0.35)',
                backgroundColor: 'rgba(255, 255, 255, 0.72)',
                fontSize: '0.92rem',
                color: '#1e293b',
                lineHeight: 1.6,
                outline: 'none',
              }}
            />

            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.75rem' }}>
              {/* Color Picker */}
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                {COLOR_KEYS.map((ck) => (
                  <button
                    key={ck}
                    type="button"
                    title={NOTE_COLORS[ck].label}
                    onClick={() => setColor(ck)}
                    style={{
                      width: '22px',
                      height: '22px',
                      borderRadius: '50%',
                      backgroundColor: NOTE_COLORS[ck].dot,
                      border: color === ck ? '2.5px solid #0f172a' : '1.5px solid #cbd5e1',
                      cursor: 'pointer',
                    }}
                  />
                ))}
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <button
                  type="button"
                  onClick={() => setEditorOpen(false)}
                  style={{
                    padding: '0.5rem 0.95rem',
                    borderRadius: '9px',
                    border: '1px solid #cbd5e1',
                    backgroundColor: '#ffffff',
                    color: '#334155',
                    fontSize: '0.82rem',
                    fontWeight: 600,
                    cursor: 'pointer',
                  }}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => void handleSave()}
                  style={{
                    padding: '0.5rem 1.15rem',
                    borderRadius: '9px',
                    border: 'none',
                    backgroundColor: '#14b268',
                    color: '#ffffff',
                    fontSize: '0.82rem',
                    fontWeight: 700,
                    cursor: saving ? 'wait' : 'pointer',
                  }}
                >
                  {saving ? 'Saving...' : 'Save Note'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
