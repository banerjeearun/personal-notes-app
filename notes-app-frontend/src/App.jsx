import React, { useState, useEffect, useRef, useCallback } from "react";

const API_BASE = window.__API_BASE__ || "";

// ─── Utility ────────────────────────────────────────────────────────
const uid = () =>
  crypto.randomUUID?.() ||
  Date.now().toString(36) + Math.random().toString(36).slice(2);

const fmt = (iso) => {
  const d = new Date(iso);
  const now = new Date();
  const diff = now - d;
  if (diff < 60000) return "Just now";
  if (diff < 3600000) return `${Math.floor(diff / 60000)}m ago`;
  if (diff < 86400000) return `${Math.floor(diff / 3600000)}h ago`;
  if (diff < 604800000) return d.toLocaleDateString("en-US", { weekday: "short", hour: "numeric", minute: "2-digit" });
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
};

const fmtFull = (iso) => {
  const d = new Date(iso);
  return d.toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric", year: "numeric" }) +
    " at " + d.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
};

// ─── Mood Colors ────────────────────────────────────────────────────
const MOODS = [
  { name: "Ember", accent: "#FF6B35", glow: "rgba(255,107,53,0.15)", soft: "rgba(255,107,53,0.06)" },
  { name: "Ocean", accent: "#0EA5E9", glow: "rgba(14,165,233,0.15)", soft: "rgba(14,165,233,0.06)" },
  { name: "Sage", accent: "#22C55E", glow: "rgba(34,197,94,0.15)", soft: "rgba(34,197,94,0.06)" },
  { name: "Orchid", accent: "#A855F7", glow: "rgba(168,85,247,0.15)", soft: "rgba(168,85,247,0.06)" },
  { name: "Rose", accent: "#F43F5E", glow: "rgba(244,63,94,0.15)", soft: "rgba(244,63,94,0.06)" },
  { name: "Honey", accent: "#EAB308", glow: "rgba(234,179,8,0.15)", soft: "rgba(234,179,8,0.06)" },
];

// ─── Storage abstraction ────────────────────────────────────────────
const storage = {
  async getAll() {
    if (API_BASE) {
      const r = await fetch(`${API_BASE}/notes`);
      return r.json();
    }
    try {
      const res = await window.storage.get("notes-data");
      return res ? JSON.parse(res.value) : [];
    } catch { return []; }
  },
  async saveAll(notes) {
    if (API_BASE) return;
    await window.storage.set("notes-data", JSON.stringify(notes));
  },
  async saveOne(note) {
    if (API_BASE) {
      await fetch(`${API_BASE}/notes`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(note),
      });
    }
  },
  async deleteOne(id) {
    if (API_BASE) {
      await fetch(`${API_BASE}/notes/${id}`, { method: "DELETE" });
    }
  },
};

// ─── CSS Keyframes ──────────────────────────────────────────────────
const injectStyles = () => {
  if (document.getElementById("transcript-styles")) return;
  const style = document.createElement("style");
  style.id = "transcript-styles";
  style.textContent = `
    *, *::before, *::after { margin: 0; padding: 0; box-sizing: border-box; }
    html, body, #root { margin: 0; padding: 0; width: 100%; height: 100%; overflow: hidden; }

    @keyframes aurora {
      0% { transform: translate(0%, 0%) rotate(0deg) scale(1); }
      25% { transform: translate(10%, -15%) rotate(90deg) scale(1.1); }
      50% { transform: translate(-5%, 10%) rotate(180deg) scale(0.95); }
      75% { transform: translate(-15%, -5%) rotate(270deg) scale(1.05); }
      100% { transform: translate(0%, 0%) rotate(360deg) scale(1); }
    }
    @keyframes aurora2 {
      0% { transform: translate(0%, 0%) rotate(0deg); }
      33% { transform: translate(-20%, 15%) rotate(120deg); }
      66% { transform: translate(15%, -10%) rotate(240deg); }
      100% { transform: translate(0%, 0%) rotate(360deg); }
    }
    @keyframes fadeSlideIn {
      from { opacity: 0; transform: translateY(8px); }
      to { opacity: 1; transform: translateY(0); }
    }
    @keyframes pulse {
      0%, 100% { opacity: 0.4; }
      50% { opacity: 1; }
    }

    .note-item { transition: all 0.2s cubic-bezier(0.4, 0, 0.2, 1); }
    .note-item:hover { background: rgba(255,255,255,0.04) !important; transform: translateX(4px); }
    .note-item.active { background: rgba(255,255,255,0.06) !important; transform: translateX(0); }

    .glass-btn {
      backdrop-filter: blur(12px);
      transition: all 0.2s cubic-bezier(0.4, 0, 0.2, 1);
    }
    .glass-btn:hover { transform: translateY(-2px); box-shadow: 0 8px 32px rgba(0,0,0,0.3); }
    .glass-btn:active { transform: translateY(0); }

    .tag-chip { transition: all 0.15s ease; cursor: pointer; }
    .tag-chip:hover { transform: scale(1.08); filter: brightness(1.2); }

    textarea::placeholder, input::placeholder { color: rgba(255,255,255,0.2); }
    textarea::-webkit-scrollbar, .notes-list::-webkit-scrollbar { width: 6px; }
    textarea::-webkit-scrollbar-track, .notes-list::-webkit-scrollbar-track { background: transparent; }
    textarea::-webkit-scrollbar-thumb, .notes-list::-webkit-scrollbar-thumb { background: rgba(255,255,255,0.08); border-radius: 3px; }
    textarea::-webkit-scrollbar-thumb:hover, .notes-list::-webkit-scrollbar-thumb:hover { background: rgba(255,255,255,0.15); }

    .save-indicator { animation: pulse 1.5s ease-in-out infinite; }

    .mood-dot { transition: all 0.2s cubic-bezier(0.4,0,0.2,1); }
    .mood-dot:hover { transform: scale(1.3) !important; }

    .del-icon-btn { transition: all 0.15s ease; }
    .del-icon-btn:hover { background: rgba(244,63,94,0.15) !important; border-color: rgba(244,63,94,0.3) !important; color: #FCA5A5 !important; }

    .fmt-btn { transition: all 0.12s ease; }
    .fmt-btn:hover { background: rgba(255,255,255,0.1) !important; color: #e4e4e7 !important; border-color: rgba(255,255,255,0.12) !important; }
    .fmt-btn:active { transform: scale(0.93); }

    .rich-editor:empty::before {
      content: "Start writing your thoughts...";
      color: rgba(255,255,255,0.2);
      pointer-events: none;
    }
    .rich-editor h3 { font-family: 'DM Serif Display', serif; font-size: 22px; font-weight: 400; color: #f4f4f5; margin: 8px 0 4px; }
    .rich-editor blockquote {
      border-left: 3px solid rgba(99,102,241,0.3); margin: 8px 0; padding: 4px 16px;
      color: rgba(255,255,255,0.5); font-style: italic;
    }
    .rich-editor ul, .rich-editor ol { padding-left: 24px; margin: 4px 0; }
    .rich-editor li { margin: 2px 0; }
    .rich-editor b, .rich-editor strong { color: #f4f4f5; font-weight: 600; }
    .rich-editor a { color: #818CF8; text-decoration: underline; }
  `;
  document.head.appendChild(style);
};

// ─── Aurora Background ──────────────────────────────────────────────
function AuroraBackground() {
  return (
    <div style={{ position: "fixed", inset: 0, zIndex: 0, overflow: "hidden", background: "#0a0a0f" }}>
      <div style={{ position: "absolute", inset: 0, background: "radial-gradient(ellipse at 20% 50%, #0d1117 0%, #0a0a0f 100%)" }} />
      <div style={{
        position: "absolute", top: "-30%", left: "-10%", width: "70%", height: "70%",
        background: "radial-gradient(circle, rgba(99,102,241,0.08) 0%, transparent 70%)",
        animation: "aurora 25s ease-in-out infinite", filter: "blur(60px)",
      }} />
      <div style={{
        position: "absolute", bottom: "-20%", right: "-10%", width: "60%", height: "60%",
        background: "radial-gradient(circle, rgba(168,85,247,0.06) 0%, transparent 70%)",
        animation: "aurora2 30s ease-in-out infinite", filter: "blur(80px)",
      }} />
      <div style={{
        position: "absolute", inset: 0, opacity: 0.03,
        backgroundImage: `url("data:image/svg+xml,%3Csvg viewBox='0 0 256 256' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='4' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E")`,
      }} />
    </div>
  );
}

// ─── Rich Editor Component (avoids cursor jump on re-render) ────

const RichEditor = React.forwardRef(({ noteId, initialContent, onChange }, ref) => {
  const editorRef = useRef(null);
  const lastNoteId = useRef(null);

  // Only set innerHTML when switching to a different note
  useEffect(() => {
    if (editorRef.current && noteId !== lastNoteId.current) {
      editorRef.current.innerHTML = initialContent || "";
      lastNoteId.current = noteId;
    }
  }, [noteId, initialContent]);

  // Expose focus via ref
  useEffect(() => {
    if (ref) {
      if (typeof ref === "function") ref(editorRef.current);
      else ref.current = editorRef.current;
    }
  });

  return (
    <div
      ref={editorRef}
      contentEditable
      suppressContentEditableWarning
      className="rich-editor"
      onInput={(e) => onChange(e.currentTarget.innerHTML)}
      style={{
        flex: 1, position: "relative", zIndex: 1,
        padding: "24px 44px 40px",
        outline: "none", overflowY: "auto",
        fontSize: 16, lineHeight: 1.9, color: "#d4d4d8",
        fontFamily: "'DM Sans', sans-serif", fontWeight: 300, letterSpacing: "0.1px",
        minHeight: 200,
      }}
    />
  );
});

// ─── Main App ───────────────────────────────────────────────────────
export default function NotesApp() {
  const [notes, setNotes] = useState([]);
  const [activeId, setActiveId] = useState(null);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [tagInput, setTagInput] = useState("");
  const [saving, setSaving] = useState(false);
  const [deleteConfirm, setDeleteConfirm] = useState(null);
  const saveTimer = useRef(null);
  const textareaRef = useRef(null);

  useEffect(() => { injectStyles(); }, []);

  useEffect(() => {
    storage.getAll().then((data) => {
      const sorted = (data || []).sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt));
      setNotes(sorted);
      setLoading(false);
    });
  }, []);

  const persist = useCallback((updated) => {
    setSaving(true);
    clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(() => {
      storage.saveAll(updated);
      const active = updated.find((n) => n.id === activeId);
      if (active) storage.saveOne(active);
      setTimeout(() => setSaving(false), 600);
    }, 400);
  }, [activeId]);

  const activeNote = notes.find((n) => n.id === activeId);
  const activeMood = activeNote?.color || MOODS[0];

  const filtered = notes.filter((n) => {
    const q = search.toLowerCase();
    const tmp = document.createElement("div");
    tmp.innerHTML = n.content || "";
    const plain = (tmp.textContent || "").toLowerCase();
    return (
      n.title.toLowerCase().includes(q) ||
      plain.includes(q) ||
      (n.tags || []).some((t) => t.toLowerCase().includes(q))
    );
  });

  const createNote = () => {
    const note = {
      id: uid(),
      title: "",
      content: "",
      tags: [],
      color: MOODS[Math.floor(Math.random() * MOODS.length)],
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    const updated = [note, ...notes];
    setNotes(updated);
    setActiveId(note.id);
    storage.saveAll(updated);
    storage.saveOne(note);
    setTimeout(() => textareaRef.current?.focus(), 150);
  };

  const updateNote = (field, value) => {
    const updated = notes.map((n) =>
      n.id === activeId ? { ...n, [field]: value, updatedAt: new Date().toISOString() } : n
    );
    setNotes(updated);
    persist(updated);
  };

  const deleteNote = (id) => {
    const updated = notes.filter((n) => n.id !== id);
    setNotes(updated);
    if (activeId === id) setActiveId(updated[0]?.id || null);
    storage.saveAll(updated);
    storage.deleteOne(id);
    setDeleteConfirm(null);
  };

  const addTag = (tag) => {
    if (!tag.trim() || (activeNote.tags || []).includes(tag.trim())) return;
    updateNote("tags", [...(activeNote.tags || []), tag.trim()]);
    setTagInput("");
  };

  const removeTag = (tag) => {
    updateNote("tags", (activeNote.tags || []).filter((t) => t !== tag));
  };

  const stripHtml = (html) => {
    const tmp = document.createElement("div");
    tmp.innerHTML = html || "";
    return tmp.textContent || tmp.innerText || "";
  };
  const plainText = activeNote ? stripHtml(activeNote.content) : "";
  const wordCount = plainText ? plainText.split(/\s+/).filter(Boolean).length : 0;
  const charCount = activeNote ? plainText.length : 0;

  return (
    <>
      <link href="https://fonts.googleapis.com/css2?family=DM+Serif+Display&family=DM+Sans:ital,wght@0,300;0,400;0,500;0,600;1,400&family=JetBrains+Mono:wght@400&display=swap" rel="stylesheet" />

      <AuroraBackground />

      <div style={{
        position: "relative", zIndex: 1,
        width: "100vw", height: "100vh",
        display: "flex",
        fontFamily: "'DM Sans', -apple-system, sans-serif",
        color: "#e4e4e7",
      }}>

        {/* ════════════════ SIDEBAR ════════════════ */}
        <aside style={{
          width: 320, minWidth: 320, height: "100vh",
          display: "flex", flexDirection: "column",
          background: "rgba(255,255,255,0.02)",
          borderRight: "1px solid rgba(255,255,255,0.06)",
          backdropFilter: "blur(40px)",
        }}>
          {/* Logo */}
          <div style={{ padding: "32px 28px 24px" }}>
            <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
              <div style={{
                width: 36, height: 36, borderRadius: 10,
                background: "linear-gradient(135deg, #6366F1, #A855F7)",
                display: "flex", alignItems: "center", justifyContent: "center",
                boxShadow: "0 4px 20px rgba(99,102,241,0.3)",
              }}>
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M17 3a2.85 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z"/>
                </svg>
              </div>
              <div>
                <h1 style={{
                  fontFamily: "'DM Serif Display', serif",
                  fontSize: 22, fontWeight: 400, margin: 0,
                  color: "#f4f4f5", letterSpacing: "-0.3px",
                }}>Transcript</h1>
              </div>
            </div>
            <p style={{ fontSize: 12, color: "rgba(255,255,255,0.25)", marginTop: 4, letterSpacing: "0.5px" }}>
              {notes.length} note{notes.length !== 1 ? "s" : ""}{" "}
              {saving && <span className="save-indicator" style={{ color: "#6366F1" }}>· saving</span>}
            </p>
          </div>

          {/* Search */}
          <div style={{ padding: "0 20px 12px" }}>
            <div style={{
              display: "flex", alignItems: "center", gap: 10,
              padding: "10px 14px",
              background: "rgba(255,255,255,0.04)",
              border: "1px solid rgba(255,255,255,0.06)",
              borderRadius: 12,
            }}>
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="rgba(255,255,255,0.25)" strokeWidth="2" strokeLinecap="round">
                <circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/>
              </svg>
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search notes..."
                style={{
                  flex: 1, background: "none", border: "none", outline: "none",
                  color: "#d4d4d8", fontSize: 13, fontFamily: "inherit",
                }}
              />
              {search && (
                <span onClick={() => setSearch("")} style={{ cursor: "pointer", color: "rgba(255,255,255,0.3)", fontSize: 13 }}>✕</span>
              )}
            </div>
          </div>

          {/* New Note */}
          <div style={{ padding: "0 20px 16px" }}>
            <button className="glass-btn" onClick={createNote} style={{
              width: "100%", padding: "11px 0",
              background: "linear-gradient(135deg, rgba(99,102,241,0.2), rgba(168,85,247,0.15))",
              border: "1px solid rgba(99,102,241,0.25)",
              borderRadius: 12, cursor: "pointer",
              color: "#c7d2fe", fontSize: 13, fontWeight: 500, fontFamily: "inherit",
              display: "flex", alignItems: "center", justifyContent: "center", gap: 8,
            }}>
              <span style={{ fontSize: 18, fontWeight: 300, lineHeight: 1 }}>+</span>
              New Note
            </button>
          </div>

          {/* Notes List */}
          <div className="notes-list" style={{ flex: 1, overflowY: "auto", padding: "0 12px 20px" }}>
            {loading ? (
              <div style={{ textAlign: "center", padding: 40 }}>
                <div style={{
                  width: 32, height: 32, margin: "0 auto 12px",
                  border: "2px solid rgba(99,102,241,0.2)",
                  borderTopColor: "#6366F1", borderRadius: "50%",
                  animation: "aurora 1s linear infinite",
                }} />
                <span style={{ fontSize: 13, color: "rgba(255,255,255,0.2)" }}>Loading notes...</span>
              </div>
            ) : filtered.length === 0 ? (
              <div style={{ textAlign: "center", padding: "48px 20px", color: "rgba(255,255,255,0.15)" }}>
                <div style={{ fontSize: 32, marginBottom: 8 }}>{search ? "🔍" : "📝"}</div>
                <div style={{ fontSize: 13 }}>{search ? "No matches found" : "Create your first note"}</div>
              </div>
            ) : (
              filtered.map((n, i) => {
                const mood = n.color || MOODS[0];
                const isActive = n.id === activeId;
                return (
                  <div
                    key={n.id}
                    className={`note-item ${isActive ? "active" : ""}`}
                    onClick={() => setActiveId(n.id)}
                    style={{
                      padding: "14px 16px", borderRadius: 12, cursor: "pointer", marginBottom: 2,
                      background: isActive ? "rgba(255,255,255,0.06)" : "transparent",
                      borderLeft: isActive ? `2px solid ${mood.accent}` : "2px solid transparent",
                      animation: `fadeSlideIn 0.3s ease ${i * 0.03}s both`,
                    }}
                  >
                    <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
                      <span style={{
                        fontSize: 14, fontWeight: 500,
                        color: isActive ? "#f4f4f5" : "#a1a1aa",
                        overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", flex: 1,
                      }}>
                        {n.title || "Untitled"}
                      </span>
                      <span style={{
                        fontSize: 10, color: "rgba(255,255,255,0.2)", whiteSpace: "nowrap",
                        fontFamily: "'JetBrains Mono', monospace",
                      }}>
                        {fmt(n.updatedAt)}
                      </span>
                    </div>
                    {n.content && (() => {
                      const tmp = document.createElement("div");
                      tmp.innerHTML = n.content;
                      const preview = tmp.textContent || "";
                      return preview ? (
                        <p style={{
                          fontSize: 12, color: "rgba(255,255,255,0.2)", marginTop: 5,
                          overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", lineHeight: 1.4,
                        }}>
                          {preview.slice(0, 90)}
                        </p>
                      ) : null;
                    })()}
                    {(n.tags || []).length > 0 && (
                      <div style={{ marginTop: 6, display: "flex", gap: 4, flexWrap: "wrap" }}>
                        {n.tags.slice(0, 3).map((t) => (
                          <span key={t} style={{
                            fontSize: 10, padding: "2px 8px", borderRadius: 20,
                            background: `${mood.accent}15`, color: mood.accent,
                            fontFamily: "'JetBrains Mono', monospace",
                          }}>{t}</span>
                        ))}
                        {n.tags.length > 3 && (
                          <span style={{ fontSize: 10, color: "rgba(255,255,255,0.15)" }}>+{n.tags.length - 3}</span>
                        )}
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>

          {/* Footer */}
          <div style={{
            padding: "14px 24px",
            borderTop: "1px solid rgba(255,255,255,0.04)",
            fontSize: 10, color: "rgba(255,255,255,0.12)",
            fontFamily: "'JetBrains Mono', monospace",
            display: "flex", justifyContent: "space-between",
          }}>
            <span>transcript v1.0</span>
            <span>aws-powered</span>
          </div>
        </aside>

        {/* ════════════════ EDITOR ════════════════ */}
        <main style={{ flex: 1, display: "flex", flexDirection: "column", overflow: "hidden", position: "relative" }}>
          {activeNote ? (
            <>
              {/* Mood glow */}
              <div style={{
                position: "absolute", top: 0, left: 0, right: 0, height: 200,
                background: `radial-gradient(ellipse at 30% 0%, ${activeMood.glow} 0%, transparent 70%)`,
                pointerEvents: "none", zIndex: 0, transition: "background 0.5s ease",
              }} />

              {/* Header */}
              <div style={{
                position: "relative", zIndex: 1, padding: "28px 44px 0",
                display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: 16,
              }}>
                <div style={{ flex: 1 }}>
                  <input
                    value={activeNote.title}
                    onChange={(e) => updateNote("title", e.target.value)}
                    placeholder="Untitled"
                    style={{
                      width: "100%", background: "none", border: "none", outline: "none",
                      fontSize: 32, fontWeight: 400,
                      fontFamily: "'DM Serif Display', serif",
                      color: "#f4f4f5", letterSpacing: "-0.5px",
                    }}
                  />
                  <div style={{
                    marginTop: 8, fontSize: 12, color: "rgba(255,255,255,0.2)",
                    fontFamily: "'JetBrains Mono', monospace",
                    display: "flex", gap: 16, alignItems: "center",
                  }}>
                    <span>{fmtFull(activeNote.updatedAt)}</span>
                    <span style={{ opacity: 0.3 }}>·</span>
                    <span>{wordCount} word{wordCount !== 1 ? "s" : ""}</span>
                    <span style={{ opacity: 0.3 }}>·</span>
                    <span>{charCount} char{charCount !== 1 ? "s" : ""}</span>
                  </div>
                </div>

                {deleteConfirm === activeNote.id ? (
                  <div style={{ display: "flex", gap: 6, flexShrink: 0, animation: "fadeSlideIn 0.2s ease" }}>
                    <button onClick={() => deleteNote(activeNote.id)} style={{
                      padding: "7px 14px", borderRadius: 8,
                      background: "rgba(244,63,94,0.15)", border: "1px solid rgba(244,63,94,0.3)",
                      color: "#F43F5E", fontSize: 12, fontFamily: "inherit", cursor: "pointer", fontWeight: 500,
                    }}>Delete</button>
                    <button onClick={() => setDeleteConfirm(null)} style={{
                      padding: "7px 14px", borderRadius: 8,
                      background: "rgba(255,255,255,0.05)", border: "1px solid rgba(255,255,255,0.08)",
                      color: "#a1a1aa", fontSize: 12, fontFamily: "inherit", cursor: "pointer",
                    }}>Cancel</button>
                  </div>
                ) : (
                  <button className="del-icon-btn" onClick={() => setDeleteConfirm(activeNote.id)} style={{
                    padding: "7px 14px", borderRadius: 8,
                    background: "rgba(244,63,94,0.08)", border: "1px solid rgba(244,63,94,0.15)",
                    color: "#F87171", cursor: "pointer",
                    display: "flex", alignItems: "center", gap: 6,
                    fontSize: 12, fontWeight: 500, fontFamily: "inherit",
                  }}>
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                      <polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>
                    </svg>
                    Delete
                  </button>
                )}
              </div>

              {/* Mood & Tags */}
              <div style={{
                position: "relative", zIndex: 1, padding: "16px 44px 12px",
                display: "flex", alignItems: "center", gap: 16, flexWrap: "wrap",
              }}>
                <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
                  {MOODS.map((m) => (
                    <div
                      key={m.name}
                      className="mood-dot"
                      onClick={() => updateNote("color", m)}
                      title={m.name}
                      style={{
                        width: activeMood.name === m.name ? 24 : 16,
                        height: activeMood.name === m.name ? 24 : 16,
                        borderRadius: "50%", background: m.accent, cursor: "pointer",
                        border: activeMood.name === m.name ? "2px solid rgba(255,255,255,0.4)" : "2px solid transparent",
                        boxShadow: activeMood.name === m.name ? `0 0 16px ${m.glow}` : "none",
                      }}
                    />
                  ))}
                </div>

                <div style={{ width: 1, height: 20, background: "rgba(255,255,255,0.06)" }} />

                <div style={{ display: "flex", gap: 6, alignItems: "center", flexWrap: "wrap", flex: 1 }}>
                  {(activeNote.tags || []).map((t) => (
                    <span key={t} className="tag-chip" onClick={() => removeTag(t)} title="Click to remove" style={{
                      fontSize: 11, padding: "4px 12px", borderRadius: 20,
                      background: `${activeMood.accent}15`, color: activeMood.accent,
                      border: `1px solid ${activeMood.accent}30`,
                      fontFamily: "'JetBrains Mono', monospace",
                    }}>
                      {t} <span style={{ opacity: 0.5, marginLeft: 4 }}>×</span>
                    </span>
                  ))}
                  <input
                    value={tagInput}
                    onChange={(e) => setTagInput(e.target.value)}
                    onKeyDown={(e) => { if (e.key === "Enter") addTag(tagInput); }}
                    placeholder="+ add tag"
                    style={{
                      background: "none", border: "none", outline: "none",
                      color: "rgba(255,255,255,0.3)", fontSize: 12,
                      fontFamily: "'JetBrains Mono', monospace", width: 80,
                    }}
                  />
                </div>
              </div>

              <div style={{ margin: "0 44px", height: 1, background: "rgba(255,255,255,0.04)" }} />

              {/* Formatting Toolbar */}
              <div style={{
                position: "relative", zIndex: 1,
                padding: "10px 44px",
                display: "flex", alignItems: "center", gap: 4,
                borderBottom: "1px solid rgba(255,255,255,0.03)",
              }}>
                {[
                  { cmd: "bold", icon: "B", style: { fontWeight: 700 }, title: "Bold (Ctrl+B)" },
                  { cmd: "italic", icon: "I", style: { fontStyle: "italic" }, title: "Italic (Ctrl+I)" },
                  { cmd: "underline", icon: "U", style: { textDecoration: "underline" }, title: "Underline (Ctrl+U)" },
                  { cmd: "strikeThrough", icon: "S", style: { textDecoration: "line-through" }, title: "Strikethrough" },
                ].map((btn) => (
                  <button
                    key={btn.cmd}
                    className="fmt-btn"
                    title={btn.title}
                    onMouseDown={(e) => {
                      e.preventDefault();
                      document.execCommand(btn.cmd, false, null);
                    }}
                    style={{
                      ...btn.style,
                      width: 32, height: 32,
                      display: "flex", alignItems: "center", justifyContent: "center",
                      background: "rgba(255,255,255,0.04)",
                      border: "1px solid rgba(255,255,255,0.06)",
                      borderRadius: 6, cursor: "pointer",
                      color: "#a1a1aa", fontSize: 13,
                      fontFamily: "'DM Sans', sans-serif",
                    }}
                  >{btn.icon}</button>
                ))}

                <div style={{ width: 1, height: 20, background: "rgba(255,255,255,0.06)", margin: "0 6px" }} />

                {[
                  { cmd: "insertUnorderedList", icon: "•—", title: "Bullet list" },
                  { cmd: "insertOrderedList", icon: "1.", title: "Numbered list" },
                ].map((btn) => (
                  <button
                    key={btn.cmd}
                    className="fmt-btn"
                    title={btn.title}
                    onMouseDown={(e) => {
                      e.preventDefault();
                      document.execCommand(btn.cmd, false, null);
                    }}
                    style={{
                      width: 32, height: 32,
                      display: "flex", alignItems: "center", justifyContent: "center",
                      background: "rgba(255,255,255,0.04)",
                      border: "1px solid rgba(255,255,255,0.06)",
                      borderRadius: 6, cursor: "pointer",
                      color: "#a1a1aa", fontSize: 11, fontWeight: 600,
                      fontFamily: "'JetBrains Mono', monospace",
                    }}
                  >{btn.icon}</button>
                ))}

                <div style={{ width: 1, height: 20, background: "rgba(255,255,255,0.06)", margin: "0 6px" }} />

                {/* Heading toggle */}
                <button
                  className="fmt-btn"
                  title="Heading"
                  onMouseDown={(e) => {
                    e.preventDefault();
                    const sel = window.getSelection();
                    if (sel.rangeCount) {
                      let node = sel.anchorNode;
                      let isHeading = false;
                      while (node && node !== e.currentTarget) {
                        if (node.nodeType === 1 && node.tagName === "H3") {
                          isHeading = true;
                          break;
                        }
                        node = node.parentElement;
                      }
                      if (isHeading) {
                        document.execCommand("formatBlock", false, "div");
                      } else {
                        document.execCommand("formatBlock", false, "h3");
                      }
                    }
                  }}
                  style={{
                    width: 32, height: 32,
                    display: "flex", alignItems: "center", justifyContent: "center",
                    background: "rgba(255,255,255,0.04)",
                    border: "1px solid rgba(255,255,255,0.06)",
                    borderRadius: 6, cursor: "pointer",
                    color: "#a1a1aa", fontSize: 13, fontWeight: 700,
                    fontFamily: "'DM Sans', sans-serif",
                  }}
                >H</button>

                {/* Quote */}
                <button
                  className="fmt-btn"
                  title="Block quote"
                  onMouseDown={(e) => {
                    e.preventDefault();
                    const sel = window.getSelection();
                    if (sel.rangeCount) {
                      let node = sel.anchorNode;
                      let isQuote = false;
                      while (node && node !== e.currentTarget) {
                        if (node.nodeType === 1 && node.tagName === "BLOCKQUOTE") {
                          isQuote = true;
                          break;
                        }
                        node = node.parentElement;
                      }
                      if (isQuote) {
                        document.execCommand("formatBlock", false, "div");
                      } else {
                        document.execCommand("formatBlock", false, "blockquote");
                      }
                    }
                  }}
                  style={{
                    width: 32, height: 32,
                    display: "flex", alignItems: "center", justifyContent: "center",
                    background: "rgba(255,255,255,0.04)",
                    border: "1px solid rgba(255,255,255,0.06)",
                    borderRadius: 6, cursor: "pointer",
                    color: "#a1a1aa", fontSize: 16,
                    fontFamily: "Georgia, serif",
                  }}
                >"</button>
              </div>

              {/* Rich Text Editor */}
              <RichEditor
                ref={textareaRef}
                noteId={activeNote.id}
                initialContent={activeNote.content}
                onChange={(html) => updateNote("content", html)}
              />
            </>
          ) : (
            <div style={{
              flex: 1, display: "flex", flexDirection: "column",
              alignItems: "center", justifyContent: "center", gap: 16, padding: 40,
            }}>
              <div style={{
                width: 80, height: 80, borderRadius: 24,
                background: "linear-gradient(135deg, rgba(99,102,241,0.1), rgba(168,85,247,0.08))",
                border: "1px solid rgba(99,102,241,0.12)",
                display: "flex", alignItems: "center", justifyContent: "center", marginBottom: 8,
              }}>
                <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="rgba(99,102,241,0.4)" strokeWidth="1.5" strokeLinecap="round">
                  <path d="M17 3a2.85 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z"/>
                </svg>
              </div>
              <h2 style={{
                fontFamily: "'DM Serif Display', serif",
                fontSize: 26, fontWeight: 400, color: "rgba(255,255,255,0.12)", letterSpacing: "-0.3px",
              }}>Start writing</h2>
              <p style={{
                fontSize: 14, color: "rgba(255,255,255,0.08)",
                maxWidth: 280, textAlign: "center", lineHeight: 1.6,
              }}>
                Select a note from the sidebar or create a new one to begin
              </p>
              <button className="glass-btn" onClick={createNote} style={{
                marginTop: 12, padding: "10px 24px",
                background: "rgba(99,102,241,0.1)", border: "1px solid rgba(99,102,241,0.15)",
                borderRadius: 12, cursor: "pointer",
                color: "#818CF8", fontSize: 13, fontWeight: 500, fontFamily: "inherit",
                display: "flex", alignItems: "center", gap: 8,
              }}>
                <span style={{ fontSize: 16 }}>+</span> New Note
              </button>
            </div>
          )}
        </main>
      </div>
    </>
  );
}