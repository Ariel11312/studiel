import React, { useState, useEffect, useMemo, useCallback } from "react";
import { Search, Plus, Pencil, Trash2, Mail, Phone } from "lucide-react";
import { supabase } from "../supabase/SupabaseClient";
import TeamModal, { SPECIALTY_OPTIONS, STATUS_OPTIONS } from "./components/TeamsModal";
import "./Teams.css";

const AVATAR_PALETTE = [
  "#6C5CE7", "#00B894", "#0984E3", "#E17055",
  "#D63384", "#20A39E", "#F6A623", "#8854D0",
];

const avatarColor = (name) => {
  let hash = 0;
  for (let i = 0; i < name.length; i++) hash = name.charCodeAt(i) + ((hash << 5) - hash);
  return AVATAR_PALETTE[Math.abs(hash) % AVATAR_PALETTE.length];
};

const specialtyColor = (value) =>
  SPECIALTY_OPTIONS.find((s) => s.value === value)?.color || "#999";

const statusPillClass = (status) => {
  if (status === "Active") return "tm-pill tm-pill-active";
  if (status === "On Leave") return "tm-pill tm-pill-onleave";
  return "tm-pill tm-pill-inactive";
};

const currency = (n) => `₱${Number(n || 0).toLocaleString()}`;

export default function TeamsPage() {
  const [teams, setTeams] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");

  const [search, setSearch] = useState("");
  const [statusTab, setStatusTab] = useState("All");
  const [activeSpecialty, setActiveSpecialty] = useState(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingMember, setEditingMember] = useState(null);
  const [saving, setSaving] = useState(false);
  const [modalError, setModalError] = useState("");

  const [pendingDelete, setPendingDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const fetchTeams = useCallback(async () => {
    setLoading(true);
    setLoadError("");
    const { data, error } = await supabase
      .from("teams")
      .select("*")
      .order("created_at", { ascending: false });

    if (error) {
      setLoadError(error.message);
    } else {
      setTeams(data || []);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    fetchTeams();
  }, [fetchTeams]);

  // ---------- Derived data ----------
  const counts = useMemo(() => {
    const c = { All: teams.length, Active: 0, "On Leave": 0, Inactive: 0 };
    teams.forEach((t) => { c[t.status] = (c[t.status] || 0) + 1; });
    return c;
  }, [teams]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return teams.filter((t) => {
      if (statusTab !== "All" && t.status !== statusTab) return false;
      if (activeSpecialty && !(t.specialties || []).includes(activeSpecialty)) return false;
      if (q) {
        const haystack = `${t.name} ${t.role} ${t.email || ""}`.toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });
  }, [teams, statusTab, activeSpecialty, search]);

  const avgRate = useMemo(() => {
    if (!teams.length) return 0;
    return Math.round(teams.reduce((sum, t) => sum + Number(t.rate || 0), 0) / teams.length);
  }, [teams]);

  // ---------- CRUD ----------
  const openCreate = () => { setEditingMember(null); setModalError(""); setModalOpen(true); };
  const openEdit = (member) => { setEditingMember(member); setModalError(""); setModalOpen(true); };
  const closeModal = () => { if (!saving) setModalOpen(false); };

  const handleSave = async (payload) => {
    setSaving(true);
    setModalError("");
    try {
      if (editingMember) {
        const { data, error } = await supabase
          .from("teams")
          .update(payload)
          .eq("id", editingMember.id)
          .select()
          .single();
        if (error) throw error;
        setTeams((prev) => prev.map((t) => (t.id === data.id ? data : t)));
      } else {
        const { data, error } = await supabase
          .from("teams")
          .insert(payload)
          .select()
          .single();
        if (error) throw error;
        setTeams((prev) => [data, ...prev]);
      }
      setModalOpen(false);
    } catch (err) {
      setModalError(err.message || "Something went wrong while saving.");
    } finally {
      setSaving(false);
    }
  };

  const confirmDelete = (member) => setPendingDelete(member);

  const handleDelete = async () => {
    if (!pendingDelete) return;
    setDeleting(true);
    const { error } = await supabase.from("teams").delete().eq("id", pendingDelete.id);
    setDeleting(false);
    if (!error) {
      setTeams((prev) => prev.filter((t) => t.id !== pendingDelete.id));
      setPendingDelete(null);
    } else {
      setLoadError(error.message);
      setPendingDelete(null);
    }
  };

  // ---------- Render ----------
  return (
    <div className="tm-page">
      <div className="tm-header">
        <div>
          <h1>Teams</h1>
          <p>Everyone who shoots, edits, and shows up for your studio.</p>
        </div>
        <button className="btn btn-primary" onClick={openCreate}>
          <Plus size={16} /> Add team member
        </button>
      </div>

      <div className="tm-stats">
        <div className="tm-stat-card">
          <div className="tm-stat-label">Total team</div>
          <div className="tm-stat-value">{teams.length}</div>
        </div>
        <div className="tm-stat-card">
          <div className="tm-stat-label">Active</div>
          <div className="tm-stat-value">{counts["Active"] || 0}</div>
        </div>
        <div className="tm-stat-card">
          <div className="tm-stat-label">On leave</div>
          <div className="tm-stat-value">{counts["On Leave"] || 0}</div>
        </div>
        <div className="tm-stat-card">
          <div className="tm-stat-label">Avg. rate / event</div>
          <div className="tm-stat-value">{currency(avgRate)}</div>
        </div>
      </div>

      <div className="tm-toolbar">
        <div className="tm-search">
          <Search size={16} />
          <input
            placeholder="Search name, role, or email…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
      </div>

      <div className="tm-tabs">
        {["All", ...STATUS_OPTIONS].map((tab) => (
          <button
            key={tab}
            className={`tm-tab${statusTab === tab ? " active" : ""}`}
            onClick={() => setStatusTab(tab)}
          >
            {tab} <span className="tm-tab-count">{counts[tab] || 0}</span>
          </button>
        ))}
      </div>

      <div className="tm-chip-row">
        {SPECIALTY_OPTIONS.map((opt) => {
          const active = activeSpecialty === opt.value;
          return (
            <button
              key={opt.value}
              className={`tm-chip${active ? " active" : ""}`}
              style={active ? { background: opt.color } : undefined}
              onClick={() => setActiveSpecialty(active ? null : opt.value)}
            >
              <span className="tm-dot" style={{ background: active ? "#fff" : opt.color }} />
              {opt.value}
            </button>
          );
        })}
      </div>

      <div className="tm-table-card">
        <div className="tm-row-grid tm-table-head">
          <div>Team member</div>
          <div className="tm-col-contact">Contact</div>
          <div className="tm-col-specialties">Specialties</div>
          <div>Rate</div>
          <div>Status</div>
          <div></div>
          <div></div>
        </div>

        {loading && <div className="tm-loading">Loading team…</div>}

        {!loading && loadError && (
          <div className="tm-error">Couldn't load your team: {loadError}</div>
        )}

        {!loading && !loadError && filtered.length === 0 && (
          <div className="tm-empty">
            <h3>No one here yet</h3>
            <p>
              {teams.length === 0
                ? "Add your first team member to start assigning them to bookings."
                : "Nothing matches your search or filters."}
            </p>
          </div>
        )}

        {!loading &&
          !loadError &&
          filtered.map((member) => (
            <div className="tm-row tm-row-grid" key={member.id}>
              <div className="tm-person">
                <div className="tm-avatar" style={{ background: avatarColor(member.name) }}>
                  {member.initials}
                </div>
                <div>
                  <div className="tm-person-name">{member.name}</div>
                  <div className="tm-person-role">{member.role}</div>
                </div>
              </div>

              <div className="tm-contact tm-col-contact">
                {member.email && (
                  <div className="tm-contact-email">
                    <Mail size={12} style={{ marginRight: 5, verticalAlign: -1 }} />
                    {member.email}
                  </div>
                )}
                {member.phone && (
                  <div className="tm-contact-phone">
                    <Phone size={11} style={{ marginRight: 5, verticalAlign: -1 }} />
                    {member.phone}
                  </div>
                )}
              </div>

              <div className="tm-specialties tm-col-specialties">
                {(member.specialties || []).map((s) => (
                  <span
                    key={s}
                    className="tm-spec-badge"
                    style={{ background: `${specialtyColor(s)}22`, color: specialtyColor(s) }}
                  >
                    {s}
                  </span>
                ))}
              </div>

              <div>
                <div className="tm-rate">{currency(member.rate)}</div>
                <div className="tm-rate-sub">per event</div>
              </div>

              <div>
                <span className={statusPillClass(member.status)}>{member.status}</span>
              </div>

              <div className="tm-row-actions">
                <button className="tm-icon-btn" onClick={() => openEdit(member)} title="Edit">
                  <Pencil size={15} />
                </button>
                <button
                  className="tm-icon-btn danger"
                  onClick={() => confirmDelete(member)}
                  title="Remove"
                >
                  <Trash2 size={15} />
                </button>
              </div>
            </div>
          ))}
      </div>

      <TeamModal
        open={modalOpen}
        member={editingMember}
        onClose={closeModal}
        onSave={handleSave}
        saving={saving}
      />
      {modalOpen && modalError && (
        <div style={{ position: "fixed", bottom: 20, right: 20, zIndex: 70 }}>
          <div className="tm-modal-error">{modalError}</div>
        </div>
      )}

      {pendingDelete && (
        <div className="tm-confirm-overlay" onClick={() => !deleting && setPendingDelete(null)}>
          <div className="tm-confirm" onClick={(e) => e.stopPropagation()}>
            <h3>Remove {pendingDelete.name}?</h3>
            <p>
              This deletes them from your team list. It won't remove past bookings that already
              reference their name.
            </p>
            <div className="tm-confirm-actions">
              <button
                className="btn btn-secondary"
                onClick={() => setPendingDelete(null)}
                disabled={deleting}
              >
                Cancel
              </button>
              <button className="btn btn-danger" onClick={handleDelete} disabled={deleting}>
                {deleting ? "Removing…" : "Remove"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}