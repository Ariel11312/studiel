import React, { useState, useEffect, useMemo, useCallback } from "react";
import {
  ChevronLeft, ChevronRight, ChevronDown, ChevronUp, CalendarDays, List,
  Search, Plus, Clock, Pencil, Trash2, Camera, Video, Aperture, Film, Users2,
} from "lucide-react";
import { supabase } from "../supabase/SupabaseClient";
import BookingModal from "../bookings/components/BookingModal";
import "./Calendar.css";

/**
 * DATA MODEL (Supabase table: bookings)
 *   id uuid, client text, initials text, rs_no text, date date,
 *   overall_status text, balance numeric, services jsonb, created_at timestamptz
 *
 * services jsonb shape: [{ type, price, time, staff, status }, ...]
 *
 * DATA MODEL (Supabase table: teams)
 *   id uuid, name text, initials text, role text, email text, phone text,
 *   status text, specialties jsonb, rate numeric
 *
 * This page owns the calendar view. Bookings.jsx links out to it via
 * onOpenCalendar — it should not be duplicated there.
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
const WEEKDAY_LABELS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MONTH_NAMES = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

const pad = (n) => String(n).padStart(2, "0");
const toISODate = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const parseISODate = (s) => {
  const [y, m, d] = s.split("-").map(Number);
  return new Date(y, m - 1, d);
};
const isSameDay = (a, b) =>
  a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
const peso = (n) => `₱${Number(n || 0).toLocaleString()}`;
const bookingTotal = (b) => (b.services || []).reduce((sum, s) => sum + Number(s.price || 0), 0);

/** Every visible cell for a 6-row month grid, including lead/trail days. */
const buildMonthGrid = (cursor) => {
  const year = cursor.getFullYear();
  const month = cursor.getMonth();
  const firstOfMonth = new Date(year, month, 1);
  const startOffset = firstOfMonth.getDay();
  const gridStart = new Date(year, month, 1 - startOffset);
  const cells = [];
  for (let i = 0; i < 42; i++) {
    const d = new Date(gridStart);
    d.setDate(gridStart.getDate() + i);
    cells.push(d);
  }
  return cells;
};

function Avatar({ initials }) {
  const idx = (initials || "??").charCodeAt(0) % 5;
  return <div className={`cal-avatar av-${idx}`}>{initials}</div>;
}

function ServiceDot({ service }) {
  const meta = SERVICE_TYPES[service.type] || SERVICE_TYPES["Photo Coverage"];
  const Icon = meta.icon;
  return (
    <span className={`cal-svc-dot-wrap ${meta.colorKey}`} title={`${service.type} — ${service.status}`}>
      <Icon size={10} />
    </span>
  );
}

function StatusSelect({ status, onChange, small }) {
  return (
    <select
      className={`cal-badge cal-badge-select ${STATUS_CLASS[status]} ${small ? "sm" : ""}`}
      value={status}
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

export default function CalendarPage() {
  const [cursor, setCursor] = useState(() => {
    const d = new Date();
    d.setDate(1);
    return d;
  });
  const [bookings, setBookings] = useState([]);
  const [teamMembers, setTeamMembers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");

  const [view, setView] = useState("month"); // "month" | "agenda"
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");
  const [staffFilter, setStaffFilter] = useState("All");

  const [selectedDate, setSelectedDate] = useState(toISODate(new Date()));
  const [expandedId, setExpandedId] = useState(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingBooking, setEditingBooking] = useState(null);
  const [prefillDate, setPrefillDate] = useState(null);
  const [saving, setSaving] = useState(false);

  const grid = useMemo(() => buildMonthGrid(cursor), [cursor]);
  const gridStartISO = toISODate(grid[0]);
  const gridEndISO = toISODate(grid[41]);
  const today = new Date();

  /* ---------------- Fetch ---------------- */
  const fetchBookings = useCallback(async () => {
    setLoading(true);
    setLoadError("");
    const { data, error } = await supabase
      .from("bookings")
      .select("*")
      .gte("date", gridStartISO)
      .lte("date", gridEndISO)
      .order("date", { ascending: true });

    if (error) setLoadError(error.message);
    else setBookings(data || []);
    setLoading(false);
  }, [gridStartISO, gridEndISO]);

  useEffect(() => {
    fetchBookings();
  }, [fetchBookings]);

  useEffect(() => {
    const fetchTeamMembers = async () => {
      const { data, error } = await supabase
        .from("teams")
        .select("id, name, role, status")
        .order("name", { ascending: true });
      if (!error) setTeamMembers(data || []);
    };
    fetchTeamMembers();
  }, []);

  /* ---------------- Filters ---------------- */
  const filteredBookings = useMemo(() => {
    const q = query.trim().toLowerCase();
    return bookings.filter((b) => {
      if (statusFilter !== "All" && b.overall_status !== statusFilter) return false;
      if (staffFilter !== "All" && !(b.services || []).some((s) => s.staff === staffFilter)) return false;
      if (q) {
        const haystack = `${b.client} ${b.rs_no || ""}`.toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });
  }, [bookings, query, statusFilter, staffFilter]);

  const bookingsByDate = useMemo(() => {
    const map = {};
    filteredBookings.forEach((b) => {
      if (!map[b.date]) map[b.date] = [];
      map[b.date].push(b);
    });
    return map;
  }, [filteredBookings]);

  const dayBookings = bookingsByDate[selectedDate] || [];

  /* ---------------- Month stats (in-month only, ignores lead/trail cells) ---------------- */
  const stats = useMemo(() => {
    const inMonth = filteredBookings.filter((b) => {
      const d = parseISODate(b.date);
      return d.getMonth() === cursor.getMonth() && d.getFullYear() === cursor.getFullYear();
    });
    const revenue = inMonth.reduce((sum, b) => sum + bookingTotal(b), 0);
    const weekFromNow = new Date(today);
    weekFromNow.setDate(today.getDate() + 7);
    const upcoming = filteredBookings.filter((b) => {
      const d = parseISODate(b.date);
      return d >= today && d <= weekFromNow;
    }).length;
    const unassignedLines = inMonth.reduce(
      (sum, b) => sum + (b.services || []).filter((s) => !s.staff).length,
      0
    );
    return { count: inMonth.length, revenue, upcoming, unassignedLines };
  }, [filteredBookings, cursor]); // eslint-disable-line react-hooks/exhaustive-deps

  /* ---------------- Agenda list (grid range, chronological) ---------------- */
  const agendaGroups = useMemo(() => {
    const dates = Object.keys(bookingsByDate).sort();
    return dates.map((date) => ({
      date,
      items: bookingsByDate[date].slice().sort((a, b) => {
        const ta = (a.services || [])[0]?.time || "";
        const tb = (b.services || [])[0]?.time || "";
        return ta.localeCompare(tb);
      }),
    }));
  }, [bookingsByDate]);

  /* ---------------- Mutations ---------------- */
  const updateOverallStatus = async (id, status) => {
    setBookings((prev) => prev.map((b) => (b.id === id ? { ...b, overall_status: status } : b)));
    const { error } = await supabase.from("bookings").update({ overall_status: status }).eq("id", id);
    if (error) {
      alert(`Status change failed to save: ${error.message}`);
      fetchBookings();
    }
  };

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
        if (data.date >= gridStartISO && data.date <= gridEndISO) {
          setBookings((prev) => [...prev, data]);
        }
        setSelectedDate(data.date);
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
  };

  /* ---------------- Modal + nav helpers ---------------- */
  const openCreateModal = (dateISO) => {
    setEditingBooking(null);
    setPrefillDate(dateISO || selectedDate);
    setModalOpen(true);
  };
  const openEditModal = (booking) => {
    setEditingBooking(booking);
    setPrefillDate(null);
    setModalOpen(true);
  };
  const closeModal = () => {
    setModalOpen(false);
    setEditingBooking(null);
    setPrefillDate(null);
  };

  const goToday = () => {
    const d = new Date();
    d.setDate(1);
    setCursor(d);
    setSelectedDate(toISODate(new Date()));
  };
  const goPrevMonth = () => setCursor((c) => new Date(c.getFullYear(), c.getMonth() - 1, 1));
  const goNextMonth = () => setCursor((c) => new Date(c.getFullYear(), c.getMonth() + 1, 1));

  const selectedDateLabel = parseISODate(selectedDate).toLocaleDateString("en-US", {
    weekday: "long", month: "long", day: "numeric",
  });

  return (
    <div className="cal-page">
      <div className="cal-header">
        <div>
          <h1>Calendar</h1>
          <p>Every shoot, plotted against the day it happens.</p>
        </div>
        <button className="btn btn-primary" onClick={() => openCreateModal(selectedDate)}>
          <Plus size={16} /> New booking
        </button>
      </div>

      <div className="cal-stats">
        <div className="cal-stat-card">
          <div className="cal-stat-label">Bookings this month</div>
          <div className="cal-stat-value">{stats.count}</div>
        </div>
        <div className="cal-stat-card">
          <div className="cal-stat-label">Revenue this month</div>
          <div className="cal-stat-value">{peso(stats.revenue)}</div>
        </div>
        <div className="cal-stat-card">
          <div className="cal-stat-label">In next 7 days</div>
          <div className="cal-stat-value">{stats.upcoming}</div>
        </div>
        <div className="cal-stat-card">
          <div className="cal-stat-label">Unassigned service lines</div>
          <div className={`cal-stat-value ${stats.unassignedLines > 0 ? "warn" : ""}`}>
            {stats.unassignedLines}
          </div>
        </div>
      </div>

      {loadError && (
        <div className="cal-error">Couldn't load bookings: {loadError}</div>
      )}

      <div className="cal-panel">
        <div className="cal-toolbar">
          <div className="cal-nav">
            <button className="cal-nav-btn" onClick={goPrevMonth} aria-label="Previous month">
              <ChevronLeft size={16} />
            </button>
            <span className="cal-nav-label">{MONTH_NAMES[cursor.getMonth()]} {cursor.getFullYear()}</span>
            <button className="cal-nav-btn" onClick={goNextMonth} aria-label="Next month">
              <ChevronRight size={16} />
            </button>
            <button className="btn-filter" onClick={goToday}>Today</button>
          </div>

          <div className="cal-search-wrap">
            <Search size={15} />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search client or reservation #"
            />
          </div>

          <select className="cal-select" value={staffFilter} onChange={(e) => setStaffFilter(e.target.value)}>
            <option value="All">All staff</option>
            {teamMembers.map((m) => (
              <option key={m.id} value={m.name}>{m.name}</option>
            ))}
          </select>

          <div className="cal-toggle">
            {[
              { key: "month", icon: CalendarDays, label: "Month" },
              { key: "agenda", icon: List, label: "Agenda" },
            ].map(({ key, icon: Icon, label }) => (
              <button key={key} onClick={() => setView(key)} className={view === key ? "active" : ""}>
                <Icon size={14} /> {label}
              </button>
            ))}
          </div>
        </div>

        <div className="cal-tabs">
          {["All", ...STATUS_OPTIONS].map((tab) => (
            <button
              key={tab}
              onClick={() => setStatusFilter(tab)}
              className={`cal-tab ${statusFilter === tab ? "active" : ""}`}
            >
              {tab}
            </button>
          ))}
        </div>

        <div className="cal-legend">
          {Object.entries(SERVICE_TYPES).map(([label, meta]) => {
            const Icon = meta.icon;
            return (
              <span key={label} className="cal-legend-item">
                <span className={`cal-svc-dot-wrap ${meta.colorKey}`}><Icon size={10} /></span>
                {label}
              </span>
            );
          })}
        </div>

        {loading ? (
          <div className="cal-empty"><p className="cal-empty-title">Loading calendar…</p></div>
        ) : view === "month" ? (
          <div className="cal-body">
            <div className="cal-grid-wrap">
              <div className="cal-weekday-row">
                {WEEKDAY_LABELS.map((w) => <div key={w} className="cal-weekday">{w}</div>)}
              </div>
              <div className="cal-grid">
                {grid.map((d) => {
                  const iso = toISODate(d);
                  const inMonth = d.getMonth() === cursor.getMonth();
                  const isToday = isSameDay(d, today);
                  const isSelected = iso === selectedDate;
                  const dayItems = bookingsByDate[iso] || [];
                  const visible = dayItems.slice(0, 3);
                  const overflow = dayItems.length - visible.length;

                  return (
                    <button
                      key={iso}
                      className={`cal-cell${inMonth ? "" : " out"}${isToday ? " today" : ""}${isSelected ? " selected" : ""}`}
                      onClick={() => setSelectedDate(iso)}
                    >
                      <span className="cal-cell-date">{d.getDate()}</span>
                      <div className="cal-cell-items">
                        {visible.map((b) => (
                          <span key={b.id} className={`cal-pill ${STATUS_CLASS[b.overall_status]}`}>
                            <span className="cal-pill-name">{b.client}</span>
                            <span className="cal-pill-dots">
                              {(b.services || []).slice(0, 3).map((s, i) => (
                                <ServiceDot key={i} service={s} />
                              ))}
                            </span>
                          </span>
                        ))}
                        {overflow > 0 && <span className="cal-pill-more">+{overflow} more</span>}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="cal-day-panel">
              <div className="cal-day-panel-head">
                <h3>{selectedDateLabel}</h3>
                <button className="btn-filter" onClick={() => openCreateModal(selectedDate)}>
                  <Plus size={13} /> Add booking
                </button>
              </div>

              {dayBookings.length === 0 && (
                <div className="cal-day-empty">
                  <p>Nothing booked on this day.</p>
                  <p className="cal-day-empty-sub">Tap "Add booking" to schedule one.</p>
                </div>
              )}

              {dayBookings.map((b) => {
                const isOpen = expandedId === b.id;
                return (
                  <div key={b.id} className="cal-day-card">
                    <div className="cal-day-card-top" onClick={() => setExpandedId(isOpen ? null : b.id)}>
                      <Avatar initials={b.initials} />
                      <div className="cal-day-card-info">
                        <p className="cal-day-card-name">{b.client}</p>
                        <p className="cal-day-card-sub">RS #{b.rs_no || "—"} · {peso(bookingTotal(b))}</p>
                      </div>
                      {isOpen ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
                    </div>

                    <div className="cal-day-card-row">
                      <StatusSelect status={b.overall_status} onChange={(s) => updateOverallStatus(b.id, s)} small />
                      <div className="cal-day-card-actions">
                        <button className="cal-icon-btn" onClick={() => openEditModal(b)} title="Edit">
                          <Pencil size={13} />
                        </button>
                        <button className="cal-icon-btn danger" onClick={() => handleDelete(b.id)} title="Delete">
                          <Trash2 size={13} />
                        </button>
                      </div>
                    </div>

                    {isOpen && (
                      <div className="cal-day-card-services">
                        {(b.services || []).map((s, i) => {
                          const meta = SERVICE_TYPES[s.type] || SERVICE_TYPES["Photo Coverage"];
                          const Icon = meta.icon;
                          return (
                            <div key={i} className={`cal-service-line ${meta.colorKey}`}>
                              <span className="cal-service-line-type"><Icon size={13} /> {s.type}</span>
                              <span className="cal-service-line-meta">
                                <Clock size={11} /> {s.time || "No time set"}
                              </span>
                              <span className="cal-service-line-meta">
                                <Users2 size={11} /> {s.staff || "Unassigned"}
                              </span>
                              <span className="cal-service-line-price">{peso(s.price)}</span>
                              <span className={`cal-badge sm ${STATUS_CLASS[s.status]}`}>{s.status}</span>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        ) : (
          <div className="cal-agenda">
            {agendaGroups.length === 0 && (
              <div className="cal-empty">
                <p className="cal-empty-title">No bookings in this range</p>
                <p className="cal-empty-sub">Try a different month or clear your filters.</p>
              </div>
            )}
            {agendaGroups.map((group) => (
              <div key={group.date} className="cal-agenda-group">
                <div className="cal-agenda-date">
                  {parseISODate(group.date).toLocaleDateString("en-US", {
                    weekday: "short", month: "short", day: "numeric",
                  })}
                  {group.date === toISODate(today) && <span className="cal-agenda-today-tag">Today</span>}
                </div>
                {group.items.map((b) => (
                  <div key={b.id} className="cal-agenda-row" onClick={() => openEditModal(b)}>
                    <Avatar initials={b.initials} />
                    <div className="cal-agenda-info">
                      <p className="cal-day-card-name">{b.client}</p>
                      <p className="cal-day-card-sub">
                        RS #{b.rs_no || "—"} · {(b.services || []).map((s) => s.time).filter(Boolean).join(", ") || "No time set"}
                      </p>
                    </div>
                    <div className="cal-agenda-svcs">
                      {(b.services || []).map((s, i) => <ServiceDot key={i} service={s} />)}
                    </div>
                    <span className={`cal-badge ${STATUS_CLASS[b.overall_status]}`}>{b.overall_status}</span>
                    <span className="cal-day-card-sub">{peso(bookingTotal(b))}</span>
                  </div>
                ))}
              </div>
            ))}
          </div>
        )}
      </div>

      <BookingModal
        open={modalOpen}
        booking={editingBooking}
        defaultDate={prefillDate}
        onClose={closeModal}
        onSave={handleSaveBooking}
        saving={saving}
      />
    </div>
  );
}