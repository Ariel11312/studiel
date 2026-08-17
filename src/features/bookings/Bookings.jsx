import React, { useState, useEffect, useMemo } from "react";
import {
  Search, Plus, SlidersHorizontal, LayoutList, CalendarDays, KanbanSquare,
  MoreHorizontal, Clock, Download, ArrowUpRight, ChevronDown, ChevronRight,
  Camera, Video, Aperture, Film, Pencil, Trash2,
} from "lucide-react";
import { supabase } from "../supabase/SupabaseClient";
import BookingModal from "./components/BookingModal";
import "./Bookings.css";

/**
 * NOTE: Calendar lives on its own route (see sidebar). This page does not
 * duplicate a calendar view — it only links out to it via `onOpenCalendar`.
 *
 * DATA MODEL (Supabase table: bookings)
 *   id uuid, client text, initials text, rs_no text, date date,
 *   overall_status text, balance numeric, services jsonb, created_at timestamptz
 *
 * services jsonb shape: [{ type, price, time, staff, status }, ...]
 * Each service line carries its own status, independent of overall_status.
 */

const SERVICE_TYPES = {
  "Photo Coverage": { icon: Camera, colorKey: "photo" },
  "Photo Booth": { icon: Aperture, colorKey: "booth" },
  "Video Coverage": { icon: Video, colorKey: "video" },
  "Video Booth": { icon: Film, colorKey: "vbooth" },
};

const STATUS_CLASS = {
  Confirmed: "confirmed",
  Pending: "pending",
  Completed: "completed",
  Cancelled: "cancelled",
};

const STATUS_OPTIONS = ["Pending", "Confirmed", "Completed", "Cancelled"];
const KANBAN_COLUMNS = ["Pending", "Confirmed", "Completed", "Cancelled"];

const peso = (n) => `₱${Number(n || 0).toLocaleString()}`;
const bookingTotal = (b) => (b.services || []).reduce((sum, s) => sum + Number(s.price || 0), 0);

function Avatar({ initials }) {
  const idx = (initials || "??").charCodeAt(0) % 5;
  return <div className={`bk-avatar av-${idx}`}>{initials}</div>;
}

/** A status badge that IS the control — changing it fires onChange. */
function StatusSelect({ status, onChange, small, disabled }) {
  return (
    <select
      className={`bk-badge bk-badge-select ${STATUS_CLASS[status]} ${small ? "sm" : ""}`}
      value={status}
      disabled={disabled}
      onClick={(e) => e.stopPropagation()}
      onChange={(e) => {
        e.stopPropagation();
        onChange(e.target.value);
      }}
    >
      {STATUS_OPTIONS.map((s) => (
        <option key={s} value={s}>{s}</option>
      ))}
    </select>
  );
}

function ServiceChip({ service }) {
  const meta = SERVICE_TYPES[service.type];
  const Icon = meta.icon;
  return (
    <span className={`bk-svc-chip ${meta.colorKey}`} title={`${service.type} — ${service.status}`}>
      <Icon size={11} />
      <span className={`bk-svc-dot ${STATUS_CLASS[service.status]}`} />
    </span>
  );
}

export default function Bookings({ onOpenCalendar = () => {} }) {
  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");
  const [view, setView] = useState("list");
  const [expanded, setExpanded] = useState([]);
  const [dragId, setDragId] = useState(null);
  const [dragOverCol, setDragOverCol] = useState(null);
  const [openMenuId, setOpenMenuId] = useState(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingBooking, setEditingBooking] = useState(null);
  const [saving, setSaving] = useState(false);

  /* ---------------- Fetch ---------------- */
  const fetchBookings = async () => {
    setLoading(true);
    setLoadError("");
    const { data, error } = await supabase
      .from("bookings")
      .select("*")
      .order("date", { ascending: true });

    if (error) {
      setLoadError(error.message);
    } else {
      setBookings(data || []);
    }
    setLoading(false);
  };

  useEffect(() => {
    fetchBookings();
  }, []);

  /* ---------------- Create / Update / Delete ---------------- */
  const handleSaveBooking = async (payload) => {
    setSaving(true);
    if (editingBooking) {
      const { data, error } = await supabase
        .from("bookings")
        .update(payload)
        .eq("id", editingBooking.id)
        .select()
        .single();
      if (!error) {
        setBookings((prev) => prev.map((b) => (b.id === editingBooking.id ? data : b)));
        closeModal();
      } else {
        alert(`Couldn't save changes: ${error.message}`);
      }
    } else {
      const { data, error } = await supabase.from("bookings").insert([payload]).select().single();
      if (!error) {
        setBookings((prev) => [...prev, data]);
        closeModal();
      } else {
        alert(`Couldn't create booking: ${error.message}`);
      }
    }
    setSaving(false);
  };

  const handleDelete = async (id) => {
    if (!window.confirm("Delete this booking? This can't be undone.")) return;
    const { error } = await supabase.from("bookings").delete().eq("id", id);
    if (!error) {
      setBookings((prev) => prev.filter((b) => b.id !== id));
    } else {
      alert(`Couldn't delete booking: ${error.message}`);
    }
    setOpenMenuId(null);
  };

  /* ---------------- Status updates ---------------- */
  const updateOverallStatus = async (id, status) => {
    setBookings((prev) => prev.map((b) => (b.id === id ? { ...b, overall_status: status } : b)));
    const { error } = await supabase.from("bookings").update({ overall_status: status }).eq("id", id);
    if (error) {
      alert(`Status change failed to save: ${error.message}`);
      fetchBookings();
    }
  };

  const updateServiceStatus = async (booking, serviceType, status) => {
    const nextServices = booking.services.map((s) =>
      s.type === serviceType ? { ...s, status } : s
    );
    setBookings((prev) =>
      prev.map((b) => (b.id === booking.id ? { ...b, services: nextServices } : b))
    );
    const { error } = await supabase
      .from("bookings")
      .update({ services: nextServices })
      .eq("id", booking.id);
    if (error) {
      alert(`Status change failed to save: ${error.message}`);
      fetchBookings();
    }
  };

  /* ---------------- Modal helpers ---------------- */
  const openCreateModal = () => {
    setEditingBooking(null);
    setModalOpen(true);
  };
  const openEditModal = (booking) => {
    setEditingBooking(booking);
    setModalOpen(true);
    setOpenMenuId(null);
  };
  const closeModal = () => {
    setModalOpen(false);
    setEditingBooking(null);
  };

  /* ---------------- Derived ---------------- */
  const filtered = useMemo(() => {
    return bookings.filter((b) => {
      const matchesQuery =
        b.client?.toLowerCase().includes(query.toLowerCase()) ||
        b.rs_no?.toLowerCase().includes(query.toLowerCase()) ||
        (b.services || []).some((s) => s.type.toLowerCase().includes(query.toLowerCase()));
      const matchesStatus = statusFilter === "All" || b.overall_status === statusFilter;
      return matchesQuery && matchesStatus;
    });
  }, [bookings, query, statusFilter]);

  const toggleExpand = (id) =>
    setExpanded((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));

  const statusTabs = ["All", ...STATUS_OPTIONS];

  const handleDrop = (newStatus) => {
    if (!dragId) return;
    updateOverallStatus(dragId, newStatus);
    setDragId(null);
    setDragOverCol(null);
  };

  return (
    <div className="bookings-page">
      {/* Page header */}
      <div className="bk-header">
        <div>
          <h1>Bookings</h1>
          <p>Every session, shoot, and event your studio has on the books.</p>
        </div>
        <div className="bk-header-actions">
          <button className="btn btn-secondary">
            <Download size={16} />
            Export
          </button>
          <button className="btn btn-primary" onClick={openCreateModal}>
            <Plus size={16} />
            New booking
          </button>
        </div>
      </div>

      {loadError && (
        <div className="bk-modal-error" style={{ marginBottom: 16 }}>
          Couldn't load bookings: {loadError}
        </div>
      )}

      {/* Toolbar */}
      <div className="bk-panel">
        <div className="bk-toolbar">
          <div className="bk-search-group">
            <div className="bk-search-wrap">
              <Search size={16} />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search client, reservation #, or service"
              />
            </div>
            <button className="btn-filter">
              <SlidersHorizontal size={14} />
              Filters
            </button>
          </div>

          <div className="bk-view-group">
            <div className="bk-toggle">
              {[
                { key: "list", icon: LayoutList, label: "List" },
                { key: "kanban", icon: KanbanSquare, label: "Kanban" },
              ].map(({ key, icon: Icon, label }) => (
                <button key={key} onClick={() => setView(key)} className={view === key ? "active" : ""}>
                  <Icon size={14} />
                  {label}
                </button>
              ))}
            </div>

            <button onClick={onOpenCalendar} className="btn-calendar-link" title="Open the Calendar page">
              <CalendarDays size={14} />
              View calendar
              <ArrowUpRight size={12} />
            </button>
          </div>
        </div>

        {/* Status tabs */}
        <div className="bk-tabs">
          {statusTabs.map((tab) => (
            <button
              key={tab}
              onClick={() => setStatusFilter(tab)}
              className={`bk-tab ${statusFilter === tab ? "active" : ""}`}
            >
              {tab}
              {tab !== "All" && (
                <span className="bk-tab-count">
                  {bookings.filter((b) => b.overall_status === tab).length}
                </span>
              )}
            </button>
          ))}
        </div>

        {/* Service legend */}
        <div className="bk-legend">
          {Object.entries(SERVICE_TYPES).map(([label, meta]) => {
            const Icon = meta.icon;
            return (
              <span key={label} className="bk-legend-item">
                <span className={`bk-svc-chip ${meta.colorKey}`}>
                  <Icon size={11} />
                </span>
                {label}
              </span>
            );
          })}
        </div>

        {loading ? (
          <div className="bk-empty">
            <p className="bk-empty-title">Loading bookings…</p>
          </div>
        ) : view === "list" ? (
          <>
            <div className="bk-table-wrap">
              <table className="bk-table">
                <thead>
                  <tr>
                    <th className="bk-th-expand"></th>
                    <th>Client</th>
                    <th>Date</th>
                    <th>Services</th>
                    <th>Balance</th>
                    <th>Status</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((b) => {
                    const total = bookingTotal(b);
                    const isOpen = expanded.includes(b.id);
                    return (
                      <React.Fragment key={b.id}>
                        <tr className="bk-main-row" onClick={() => toggleExpand(b.id)}>
                          <td className="bk-th-expand">
                            {isOpen ? <ChevronDown size={15} /> : <ChevronRight size={15} />}
                          </td>
                          <td>
                            <div className="bk-client-cell">
                              <Avatar initials={b.initials} />
                              <div>
                                <p className="bk-client-name">{b.client}</p>
                                <p className="bk-client-id">RS #{b.rs_no || "—"}</p>
                              </div>
                            </div>
                          </td>
                          <td>
                            <p className="bk-cell-primary">{b.date}</p>
                          </td>
                          <td>
                            <div className="bk-svc-row">
                              {(b.services || []).map((s) => (
                                <ServiceChip key={s.type} service={s} />
                              ))}
                            </div>
                          </td>
                          <td>
                            <p className="bk-cell-primary">
                              {b.balance > 0 ? peso(b.balance) : "Paid in full"}
                            </p>
                            <p className="bk-cell-sub">of {peso(total)} total</p>
                          </td>
                          <td>
                            <StatusSelect
                              status={b.overall_status}
                              onChange={(status) => updateOverallStatus(b.id, status)}
                            />
                          </td>
                          <td className="bk-row-actions-cell">
                            <button
                              className="bk-row-menu-btn"
                              onClick={(e) => {
                                e.stopPropagation();
                                setOpenMenuId(openMenuId === b.id ? null : b.id);
                              }}
                            >
                              <MoreHorizontal />
                            </button>
                            {openMenuId === b.id && (
                              <div className="bk-row-menu" onClick={(e) => e.stopPropagation()}>
                                <button onClick={() => openEditModal(b)}>
                                  <Pencil size={13} /> Edit
                                </button>
                                <button className="danger" onClick={() => handleDelete(b.id)}>
                                  <Trash2 size={13} /> Delete
                                </button>
                              </div>
                            )}
                          </td>
                        </tr>

                        {isOpen && (
                          <tr className="bk-detail-row">
                            <td colSpan={7}>
                              <div className="bk-detail-panel">
                                {(b.services || []).map((s) => {
                                  const meta = SERVICE_TYPES[s.type];
                                  const Icon = meta.icon;
                                  return (
                                    <div key={s.type} className={`bk-detail-line ${meta.colorKey}`}>
                                      <div className="bk-detail-line-label">
                                        <Icon size={14} />
                                        <span>{s.type}</span>
                                      </div>
                                      <div className="bk-detail-line-meta">
                                        <span className="bk-cell-sub">
                                          <Clock /> {s.time || "—"}
                                        </span>
                                        <span className="bk-cell-sub">Staff: {s.staff || "Unassigned"}</span>
                                        <span className="bk-cell-primary">{peso(s.price)}</span>
                                        <StatusSelect
                                          status={s.status}
                                          small
                                          onChange={(status) => updateServiceStatus(b, s.type, status)}
                                        />
                                      </div>
                                    </div>
                                  );
                                })}
                              </div>
                            </td>
                          </tr>
                        )}
                      </React.Fragment>
                    );
                  })}
                  {filtered.length === 0 && (
                    <tr>
                      <td colSpan={7} className="bk-empty">
                        <p className="bk-empty-title">No bookings match your search</p>
                        <p className="bk-empty-sub">Try a different name, date, or status filter — or create one.</p>
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            <div className="bk-footer">
              <span>
                Showing <strong>{filtered.length}</strong> of <strong>{bookings.length}</strong> bookings
              </span>
            </div>
          </>
        ) : (
          <div className="bk-kanban">
            {KANBAN_COLUMNS.map((col) => {
              const cards = filtered.filter((b) => b.overall_status === col);
              return (
                <div
                  key={col}
                  className={`bk-kanban-col ${dragOverCol === col ? "drag-over" : ""}`}
                  onDragOver={(e) => { e.preventDefault(); setDragOverCol(col); }}
                  onDragLeave={() => setDragOverCol((c) => (c === col ? null : c))}
                  onDrop={(e) => { e.preventDefault(); handleDrop(col); }}
                >
                  <div className="bk-kanban-col-head">
                    <span className={`bk-kanban-dot ${STATUS_CLASS[col]}`} />
                    <span className="bk-kanban-col-title">{col}</span>
                    <span className="bk-kanban-col-count">{cards.length}</span>
                  </div>

                  <div className="bk-kanban-col-body">
                    {cards.map((b) => (
                      <div
                        key={b.id}
                        className={`bk-kanban-card ${dragId === b.id ? "dragging" : ""}`}
                        draggable
                        onDragStart={() => setDragId(b.id)}
                        onDragEnd={() => { setDragId(null); setDragOverCol(null); }}
                        onClick={() => openEditModal(b)}
                      >
                        <div className="bk-kanban-card-top">
                          <Avatar initials={b.initials} />
                          <div>
                            <p className="bk-client-name">{b.client}</p>
                            <p className="bk-client-id">RS #{b.rs_no || "—"}</p>
                          </div>
                        </div>
                        <p className="bk-cell-sub">
                          <Clock /> {b.date}
                        </p>
                        <div className="bk-svc-row">
                          {(b.services || []).map((s) => (
                            <ServiceChip key={s.type} service={s} />
                          ))}
                        </div>
                        <p className="bk-cell-primary" style={{ marginTop: 6 }}>
                          {b.balance > 0 ? `${peso(b.balance)} due` : "Paid in full"}
                        </p>
                      </div>
                    ))}
                    {cards.length === 0 && <div className="bk-kanban-empty">Drop a booking here</div>}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      <BookingModal
        open={modalOpen}
        booking={editingBooking}
        onClose={closeModal}
        onSave={handleSaveBooking}
        saving={saving}
      />
    </div>
  );
}