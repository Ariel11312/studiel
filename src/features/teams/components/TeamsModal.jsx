import React, { useState, useEffect } from "react";
import { X } from "lucide-react";

export const ROLE_OPTIONS = [
  "Lead Photographer",
  "Photographer",
  "Videographer",
  "Editor",
  "Booth Operator",
  "Coordinator",
];

export const SPECIALTY_OPTIONS = [
  { value: "Photo Coverage", color: "var(--tm-photo-coverage)" },
  { value: "Photo Booth", color: "var(--tm-photo-booth)" },
  { value: "Video Coverage", color: "var(--tm-video-coverage)" },
  { value: "Video Booth", color: "var(--tm-video-booth)" },
];

export const STATUS_OPTIONS = ["Active", "On Leave", "Inactive"];

const emptyMember = () => ({
  name: "",
  role: "Photographer",
  email: "",
  phone: "",
  status: "Active",
  specialties: [],
  rate: "",
  joined_date: new Date().toISOString().slice(0, 10),
  notes: "",
});

const initialsFromName = (name) =>
  name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() || "")
    .join("") || "??";

/**
 * member = null -> create mode
 * member = {...} -> edit mode, pre-filled
 */
export default function TeamModal({ open, member, onClose, onSave, saving }) {
  const [form, setForm] = useState(emptyMember());
  const [error, setError] = useState("");

  useEffect(() => {
    if (!open) return;
    if (member) {
      setForm({
        name: member.name || "",
        role: member.role || "Photographer",
        email: member.email || "",
        phone: member.phone || "",
        status: member.status || "Active",
        specialties: member.specialties || [],
        rate: member.rate != null ? String(member.rate) : "",
        joined_date: member.joined_date || new Date().toISOString().slice(0, 10),
        notes: member.notes || "",
      });
    } else {
      setForm(emptyMember());
    }
    setError("");
  }, [open, member]);

  if (!open) return null;

  const set = (field, value) => setForm((prev) => ({ ...prev, [field]: value }));

  const toggleSpecialty = (value) => {
    setForm((prev) => {
      const has = prev.specialties.includes(value);
      return {
        ...prev,
        specialties: has
          ? prev.specialties.filter((s) => s !== value)
          : [...prev.specialties, value],
      };
    });
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!form.name.trim()) return setError("Name is required.");
    if (!form.role) return setError("Role is required.");
    if (form.email && !/^\S+@\S+\.\S+$/.test(form.email)) {
      return setError("Enter a valid email, or leave it blank.");
    }
    if (form.rate && isNaN(Number(form.rate))) {
      return setError("Rate must be a number.");
    }

    onSave({
      name: form.name.trim(),
      initials: initialsFromName(form.name),
      role: form.role,
      email: form.email.trim(),
      phone: form.phone.trim(),
      status: form.status,
      specialties: form.specialties,
      rate: Number(form.rate) || 0,
      joined_date: form.joined_date,
      notes: form.notes.trim(),
    });
  };

  return (
    <div className="tm-modal-overlay" onClick={onClose}>
      <div className="tm-modal" onClick={(e) => e.stopPropagation()}>
        <div className="tm-modal-header">
          <h2>{member ? "Edit team member" : "Add team member"}</h2>
          <button className="tm-modal-close" onClick={onClose} type="button">
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="tm-modal-body">
          {error && <div className="tm-modal-error">{error}</div>}

          <div className="tm-form-grid">
            <label className="tm-field">
              <span>Full name</span>
              <input
                value={form.name}
                onChange={(e) => set("name", e.target.value)}
                placeholder="e.g. Aaron Dizon"
              />
            </label>
            <label className="tm-field">
              <span>Role</span>
              <select value={form.role} onChange={(e) => set("role", e.target.value)}>
                {ROLE_OPTIONS.map((r) => (
                  <option key={r} value={r}>{r}</option>
                ))}
              </select>
            </label>
            <label className="tm-field">
              <span>Email</span>
              <input
                type="email"
                value={form.email}
                onChange={(e) => set("email", e.target.value)}
                placeholder="name@studiel.ph"
              />
            </label>
            <label className="tm-field">
              <span>Phone</span>
              <input
                value={form.phone}
                onChange={(e) => set("phone", e.target.value)}
                placeholder="0917 000 0000"
              />
            </label>
            <label className="tm-field">
              <span>Rate per event (₱)</span>
              <input
                type="number"
                min="0"
                value={form.rate}
                onChange={(e) => set("rate", e.target.value)}
                placeholder="0"
              />
            </label>
            <label className="tm-field">
              <span>Status</span>
              <select value={form.status} onChange={(e) => set("status", e.target.value)}>
                {STATUS_OPTIONS.map((s) => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>
            </label>
            <label className="tm-field">
              <span>Joined date</span>
              <input
                type="date"
                value={form.joined_date}
                onChange={(e) => set("joined_date", e.target.value)}
              />
            </label>
          </div>

          <div className="tm-specialty-picker">
            <span>Specialties</span>
            <div className="tm-specialty-options">
              {SPECIALTY_OPTIONS.map((opt) => {
                const checked = form.specialties.includes(opt.value);
                return (
                  <label
                    key={opt.value}
                    className={`tm-specialty-option${checked ? " checked" : ""}`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleSpecialty(opt.value)}
                    />
                    {opt.value}
                  </label>
                );
              })}
            </div>
          </div>

          <label className="tm-field tm-field-full" style={{ marginBottom: 4 }}>
            <span>Notes</span>
            <textarea
              rows={3}
              value={form.notes}
              onChange={(e) => set("notes", e.target.value)}
              placeholder="Optional — availability, gear owned, preferred shoots…"
            />
          </label>

          <div className="tm-modal-footer">
            <button type="button" className="btn btn-secondary" onClick={onClose}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary" disabled={saving}>
              {saving ? "Saving…" : member ? "Save changes" : "Add member"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}