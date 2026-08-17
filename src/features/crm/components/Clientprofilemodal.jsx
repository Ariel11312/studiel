import React, { useState, useEffect, useMemo } from "react";
import {
  X, Mail, Phone, MapPin, Tag, Plus, Clock, MessageSquare, PhoneCall,
  CalendarPlus, StickyNote, Pencil, Check, ExternalLink,
} from "lucide-react";
import { supabase } from "../../supabase/SupabaseClient";

const peso = (n) => `₱${Number(n || 0).toLocaleString()}`;
const bookingTotal = (b) => (b.services || []).reduce((sum, s) => sum + Number(s.price || 0), 0);

const NOTE_TYPES = [
  { key: "note", label: "Note", icon: StickyNote },
  { key: "call", label: "Call", icon: PhoneCall },
  { key: "email", label: "Email", icon: Mail },
  { key: "meeting", label: "Meeting", icon: CalendarPlus },
  { key: "message", label: "Message", icon: MessageSquare },
];

const TAB_OPTIONS = ["Overview", "Bookings", "Activity"];

export default function ClientProfileModal({ open, client, onClose, onContactSaved, onOpenBooking }) {
  // ---- ALL hooks must run on every render, in the same order, every time ----
  // (previously the `if (!open || !client) return null;` guard sat between
  // hook calls, which meant the `useMemo` below was skipped on some renders
  // and called on others -> "Rendered more hooks than during the previous
  // render." Moving the guard to AFTER every hook call fixes it.)

  const [tab, setTab] = useState("Overview");
  const [editingContact, setEditingContact] = useState(false);
  const [contactForm, setContactForm] = useState({ email: "", phone: "", address: "", source: "", tags: "" });
  const [savingContact, setSavingContact] = useState(false);

  const [notes, setNotes] = useState([]);
  const [notesLoading, setNotesLoading] = useState(false);
  const [notesError, setNotesError] = useState("");
  const [newNoteType, setNewNoteType] = useState("note");
  const [newNoteContent, setNewNoteContent] = useState("");
  const [savingNote, setSavingNote] = useState(false);

  useEffect(() => {
    if (!open || !client) return;
    setTab("Overview");
    setEditingContact(false);
    setContactForm({
      email: client.contact?.email || "",
      phone: client.contact?.phone || "",
      address: client.contact?.address || "",
      source: client.contact?.source || "",
      tags: (client.contact?.tags || []).join(", "),
    });
    if (client.contact?.id) {
      fetchNotes(client.contact.id);
    } else {
      setNotes([]);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, client]);

  // Guard the *contents* of the memo, not the hook call itself, so this
  // hook always runs regardless of whether `client` is present yet.
  const sortedBookings = useMemo(
    () => [...(client?.bookings || [])].sort((a, b) => (b.date || "").localeCompare(a.date || "")),
    [client]
  );

  // ---- Safe to bail out now: every hook above has already been called ----
  if (!open || !client) return null;

  const fetchNotes = async (clientId) => {
    setNotesLoading(true);
    setNotesError("");
    const { data, error } = await supabase
      .from("client_notes")
      .select("*")
      .eq("client_id", clientId)
      .order("created_at", { ascending: false });
    if (error) setNotesError(error.message);
    else setNotes(data || []);
    setNotesLoading(false);
  };

  /** Upserts the `clients` row (creating it the first time) and returns it. */
  const ensureClientRow = async (extra = {}) => {
    const payload = {
      name: client.name,
      initials: client.initials,
      ...extra,
    };
    const { data, error } = await supabase
      .from("clients")
      .upsert(payload, { onConflict: "name" })
      .select()
      .single();
    if (error) throw error;
    return data;
  };

  const handleSaveContact = async () => {
    setSavingContact(true);
    try {
      const row = await ensureClientRow({
        email: contactForm.email.trim() || null,
        phone: contactForm.phone.trim() || null,
        address: contactForm.address.trim() || null,
        source: contactForm.source.trim() || null,
        tags: contactForm.tags
          .split(",")
          .map((t) => t.trim())
          .filter(Boolean),
      });
      onContactSaved(row);
      client.contact = row; // keep local reference in sync for this open session
      setEditingContact(false);
      if (row.id) fetchNotes(row.id);
    } catch (err) {
      alert(`Couldn't save contact info: ${err.message}`);
    }
    setSavingContact(false);
  };

  const handleAddNote = async () => {
    if (!newNoteContent.trim()) return;
    setSavingNote(true);
    try {
      let contact = client.contact;
      if (!contact?.id) {
        contact = await ensureClientRow();
        onContactSaved(contact);
        client.contact = contact;
      }
      const { data, error } = await supabase
        .from("client_notes")
        .insert([{ client_id: contact.id, type: newNoteType, content: newNoteContent.trim() }])
        .select()
        .single();
      if (error) throw error;
      setNotes((prev) => [data, ...prev]);
      setNewNoteContent("");
    } catch (err) {
      alert(`Couldn't add note: ${err.message}`);
    }
    setSavingNote(false);
  };

  const clientSince = sortedBookings.length
    ? sortedBookings[sortedBookings.length - 1].date
    : client.contact?.created_at?.slice(0, 10);

  return (
    <div className="cl-modal-overlay" onClick={onClose}>
      <div className="cl-modal" onClick={(e) => e.stopPropagation()}>
        <div className="cl-modal-header">
          <div className="cl-modal-header-id">
            <div className={`cl-avatar-lg av-${(client.initials || "??").charCodeAt(0) % 5}`}>
              {client.initials}
            </div>
            <div>
              <h2>{client.name}</h2>
              <p className="cl-modal-sub">Client since {clientSince || "—"}</p>
            </div>
          </div>
          <button className="cl-modal-close" onClick={onClose}>
            <X size={18} />
          </button>
        </div>

        <div className="cl-modal-stats">
          <div><span className="cl-modal-stat-value">{client.bookings.length}</span><span className="cl-modal-stat-label">Bookings</span></div>
          <div><span className="cl-modal-stat-value">{peso(client.totalRevenue)}</span><span className="cl-modal-stat-label">Lifetime revenue</span></div>
          <div><span className={`cl-modal-stat-value ${client.totalBalance > 0 ? "cl-balance-due" : ""}`}>{peso(client.totalBalance)}</span><span className="cl-modal-stat-label">Balance due</span></div>
        </div>

        <div className="cl-modal-tabs">
          {TAB_OPTIONS.map((t) => (
            <button key={t} className={tab === t ? "active" : ""} onClick={() => setTab(t)}>{t}</button>
          ))}
        </div>

        <div className="cl-modal-body">
          {tab === "Overview" && (
            <div className="cl-overview">
              <div className="cl-overview-head">
                <span>Contact info</span>
                {!editingContact ? (
                  <button className="btn-filter" onClick={() => setEditingContact(true)}>
                    <Pencil size={13} /> Edit
                  </button>
                ) : (
                  <button className="btn-filter" onClick={handleSaveContact} disabled={savingContact}>
                    <Check size={13} /> {savingContact ? "Saving…" : "Save"}
                  </button>
                )}
              </div>

              {editingContact ? (
                <div className="cl-contact-form">
                  <label>
                    <span>Email</span>
                    <input value={contactForm.email} onChange={(e) => setContactForm((f) => ({ ...f, email: e.target.value }))} placeholder="client@email.com" />
                  </label>
                  <label>
                    <span>Phone</span>
                    <input value={contactForm.phone} onChange={(e) => setContactForm((f) => ({ ...f, phone: e.target.value }))} placeholder="09xx xxx xxxx" />
                  </label>
                  <label>
                    <span>Address</span>
                    <input value={contactForm.address} onChange={(e) => setContactForm((f) => ({ ...f, address: e.target.value }))} placeholder="City, Province" />
                  </label>
                  <label>
                    <span>Source</span>
                    <input value={contactForm.source} onChange={(e) => setContactForm((f) => ({ ...f, source: e.target.value }))} placeholder="Referral, Facebook, Walk-in…" />
                  </label>
                  <label className="cl-contact-form-wide">
                    <span>Tags (comma separated)</span>
                    <input value={contactForm.tags} onChange={(e) => setContactForm((f) => ({ ...f, tags: e.target.value }))} placeholder="VIP, Repeat client, Wedding" />
                  </label>
                </div>
              ) : (
                <div className="cl-contact-view">
                  <p><Mail size={13} /> {client.contact?.email || "—"}</p>
                  <p><Phone size={13} /> {client.contact?.phone || "—"}</p>
                  <p><MapPin size={13} /> {client.contact?.address || "—"}</p>
                  <p><Tag size={13} /> {client.contact?.source || "—"}</p>
                  {client.contact?.tags?.length > 0 && (
                    <div className="cl-tag-row" style={{ marginTop: 6 }}>
                      {client.contact.tags.map((t) => <span key={t} className="cl-tag"><Tag size={10} />{t}</span>)}
                    </div>
                  )}
                </div>
              )}

              <div className="cl-overview-head" style={{ marginTop: 20 }}>
                <span>Recent activity</span>
              </div>
              {notes.slice(0, 3).map((n) => <NoteRow key={n.id} note={n} />)}
              {notes.length === 0 && <p className="cl-cell-sub muted">No activity logged yet.</p>}
            </div>
          )}

          {tab === "Bookings" && (
            <div className="cl-bookings-list">
              {sortedBookings.map((b) => (
                <div key={b.id} className="cl-booking-row" onClick={() => onOpenBooking(b)}>
                  <div>
                    <p className="cl-cell-primary">{b.date} — RS #{b.rs_no || "—"}</p>
                    <p className="cl-cell-sub">
                      {(b.services || []).map((s) => s.type).join(", ")}
                    </p>
                  </div>
                  <div className="cl-booking-row-right">
                    <span className={`cl-status-pill ${b.overall_status?.toLowerCase()}`}>{b.overall_status}</span>
                    <p className="cl-cell-primary">{peso(bookingTotal(b))}</p>
                    <ExternalLink size={14} />
                  </div>
                </div>
              ))}
              {sortedBookings.length === 0 && <p className="cl-cell-sub muted">No bookings yet for this client.</p>}
            </div>
          )}

          {tab === "Activity" && (
            <div className="cl-activity">
              <div className="cl-note-composer">
                <div className="cl-note-type-row">
                  {NOTE_TYPES.map(({ key, label, icon: Icon }) => (
                    <button
                      key={key}
                      type="button"
                      className={`cl-note-type-btn ${newNoteType === key ? "active" : ""}`}
                      onClick={() => setNewNoteType(key)}
                    >
                      <Icon size={13} /> {label}
                    </button>
                  ))}
                </div>
                <textarea
                  rows={2}
                  placeholder="Log a call, message, or note about this client…"
                  value={newNoteContent}
                  onChange={(e) => setNewNoteContent(e.target.value)}
                />
                <button className="btn btn-primary" onClick={handleAddNote} disabled={savingNote || !newNoteContent.trim()}>
                  <Plus size={14} /> {savingNote ? "Adding…" : "Add to log"}
                </button>
              </div>

              <div className="cl-note-timeline">
                {notesLoading && <p className="cl-cell-sub muted">Loading activity…</p>}
                {notesError && <p className="cl-error">{notesError}</p>}
                {notes.map((n) => <NoteRow key={n.id} note={n} expanded />)}
                {!notesLoading && notes.length === 0 && (
                  <p className="cl-cell-sub muted">Nothing logged yet — add the first note above.</p>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function NoteRow({ note, expanded }) {
  const meta = NOTE_TYPES.find((t) => t.key === note.type) || NOTE_TYPES[0];
  const Icon = meta.icon;
  const when = new Date(note.created_at);
  return (
    <div className={`cl-note-row ${expanded ? "expanded" : ""}`}>
      <div className={`cl-note-icon ${note.type}`}><Icon size={13} /></div>
      <div className="cl-note-row-body">
        <p className="cl-note-content">{note.content}</p>
        <p className="cl-cell-sub"><Clock size={11} /> {when.toLocaleDateString()} · {when.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}</p>
      </div>
    </div>
  );
}