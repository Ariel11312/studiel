import React, { useState, useEffect, useMemo } from "react";
import {
  Search, LayoutList, Tag, ArrowUpRight, ChevronRight, Mail, Phone,
  Users, Wallet, CalendarCheck2, SlidersHorizontal,
} from "lucide-react";
import { supabase } from "../supabase/SupabaseClient";
import ClientProfileModal from "./components/ClientProfileModal";
import "./Clients.css";

/**
 * DATA MODEL
 *   bookings: id, client (text), initials, rs_no, date, overall_status,
 *             balance, services jsonb, created_at
 *   clients:  id, name (unique, matched against bookings.client),
 *             initials, email, phone, address, source, tags[]
 *   client_notes: id, client_id, type, content, created_at
 *
 * Clients are DERIVED from bookings.client (grouped), then merged with
 * the `clients` table for contact info. A client with no `clients` row
 * yet still shows up here (from their bookings) — the row is created
 * the first time you save contact info in their profile.
 */

const peso = (n) => `₱${Number(n || 0).toLocaleString()}`;
const bookingTotal = (b) => (b.services || []).reduce((sum, s) => sum + Number(s.price || 0), 0);

const initialsFromName = (name) =>
  (name || "")
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() || "")
    .join("") || "??";

function Avatar({ initials }) {
  const idx = (initials || "??").charCodeAt(0) % 5;
  return <div className={`cl-avatar av-${idx}`}>{initials}</div>;
}

const SORT_OPTIONS = [
  { key: "recent", label: "Most recent booking" },
  { key: "revenue", label: "Highest lifetime revenue" },
  { key: "balance", label: "Highest balance due" },
  { key: "name", label: "Name (A–Z)" },
];

export default function Clients({ onOpenBooking = () => {} }) {
  const [bookings, setBookings] = useState([]);
  const [clientRows, setClientRows] = useState([]); // rows from `clients` table
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [query, setQuery] = useState("");
  const [sortKey, setSortKey] = useState("recent");
  const [selectedClient, setSelectedClient] = useState(null); // merged client object
  const [modalOpen, setModalOpen] = useState(false);

  const fetchAll = async () => {
    setLoading(true);
    setLoadError("");
    const [bookingsRes, clientsRes] = await Promise.all([
      supabase.from("bookings").select("*").order("date", { ascending: false }),
      supabase.from("clients").select("*"),
    ]);

    if (bookingsRes.error) {
      setLoadError(bookingsRes.error.message);
    } else {
      setBookings(bookingsRes.data || []);
    }
    // clients table is optional infrastructure — don't hard-fail if it's missing yet
    if (!clientsRes.error) setClientRows(clientsRes.data || []);
    setLoading(false);
  };

  useEffect(() => {
    fetchAll();
  }, []);

  /* ---------------- Aggregate bookings -> client cards ---------------- */
  const clients = useMemo(() => {
    const byName = new Map();

    for (const b of bookings) {
      const key = (b.client || "").trim().toLowerCase();
      if (!key) continue;
      if (!byName.has(key)) {
        byName.set(key, {
          key,
          name: b.client.trim(),
          initials: b.initials || initialsFromName(b.client),
          bookings: [],
          totalRevenue: 0,
          totalBalance: 0,
          lastDate: null,
          statusCounts: {},
        });
      }
      const entry = byName.get(key);
      entry.bookings.push(b);
      entry.totalRevenue += bookingTotal(b);
      entry.totalBalance += Number(b.balance || 0);
      entry.statusCounts[b.overall_status] = (entry.statusCounts[b.overall_status] || 0) + 1;
      if (!entry.lastDate || b.date > entry.lastDate) entry.lastDate = b.date;
    }

    // merge in contact-info rows from `clients` table, incl. clients with no bookings yet
    for (const row of clientRows) {
      const key = (row.name || "").trim().toLowerCase();
      if (!byName.has(key)) {
        byName.set(key, {
          key,
          name: row.name,
          initials: row.initials || initialsFromName(row.name),
          bookings: [],
          totalRevenue: 0,
          totalBalance: 0,
          lastDate: null,
          statusCounts: {},
        });
      }
      byName.get(key).contact = row;
    }

    return Array.from(byName.values());
  }, [bookings, clientRows]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    let list = clients.filter((c) => {
      if (!q) return true;
      return (
        c.name.toLowerCase().includes(q) ||
        c.contact?.email?.toLowerCase().includes(q) ||
        c.contact?.phone?.toLowerCase().includes(q) ||
        (c.contact?.tags || []).some((t) => t.toLowerCase().includes(q))
      );
    });

    list = [...list].sort((a, b) => {
      switch (sortKey) {
        case "revenue":
          return b.totalRevenue - a.totalRevenue;
        case "balance":
          return b.totalBalance - a.totalBalance;
        case "name":
          return a.name.localeCompare(b.name);
        case "recent":
        default:
          return (b.lastDate || "").localeCompare(a.lastDate || "");
      }
    });

    return list;
  }, [clients, query, sortKey]);

  const totals = useMemo(
    () => ({
      clients: clients.length,
      revenue: clients.reduce((s, c) => s + c.totalRevenue, 0),
      balance: clients.reduce((s, c) => s + c.totalBalance, 0),
    }),
    [clients]
  );

  const openProfile = (client) => {
    setSelectedClient(client);
    setModalOpen(true);
  };

  const closeProfile = () => {
    setModalOpen(false);
    setSelectedClient(null);
  };

  /** Called by the modal after it creates/updates a `clients` row. */
  const handleContactSaved = (row) => {
    setClientRows((prev) => {
      const exists = prev.some((r) => r.id === row.id);
      return exists ? prev.map((r) => (r.id === row.id ? row : r)) : [...prev, row];
    });
  };

  return (
    <div className="cl-page">
      <div className="cl-header">
        <div>
          <h1>Clients</h1>
          <p>Every person and company who's booked your studio, in one place.</p>
        </div>
      </div>

      {loadError && (
        <div className="cl-error" style={{ marginBottom: 16 }}>
          Couldn't load bookings: {loadError}
        </div>
      )}

      <div className="cl-stats">
        <div className="cl-stat-card">
          <div className="cl-stat-icon users"><Users size={16} /></div>
          <div>
            <p className="cl-stat-value">{totals.clients}</p>
            <p className="cl-stat-label">Total clients</p>
          </div>
        </div>
        <div className="cl-stat-card">
          <div className="cl-stat-icon revenue"><Wallet size={16} /></div>
          <div>
            <p className="cl-stat-value">{peso(totals.revenue)}</p>
            <p className="cl-stat-label">Lifetime revenue</p>
          </div>
        </div>
        <div className="cl-stat-card">
          <div className="cl-stat-icon balance"><CalendarCheck2 size={16} /></div>
          <div>
            <p className="cl-stat-value">{peso(totals.balance)}</p>
            <p className="cl-stat-label">Balance outstanding</p>
          </div>
        </div>
      </div>

      <div className="cl-panel">
        <div className="cl-toolbar">
          <div className="cl-search-wrap">
            <Search size={16} />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search name, email, phone, or tag"
            />
          </div>
          <div className="cl-sort-wrap">
            <SlidersHorizontal size={14} />
            <select value={sortKey} onChange={(e) => setSortKey(e.target.value)}>
              {SORT_OPTIONS.map((o) => (
                <option key={o.key} value={o.key}>{o.label}</option>
              ))}
            </select>
          </div>
        </div>

        {loading ? (
          <div className="cl-empty">
            <p className="cl-empty-title">Loading clients…</p>
          </div>
        ) : (
          <div className="cl-table-wrap">
            <table className="cl-table">
              <thead>
                <tr>
                  <th>Client</th>
                  <th>Contact</th>
                  <th>Bookings</th>
                  <th>Lifetime revenue</th>
                  <th>Balance due</th>
                  <th>Last booking</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((c) => (
                  <tr key={c.key} className="cl-row" onClick={() => openProfile(c)}>
                    <td>
                      <div className="cl-client-cell">
                        <Avatar initials={c.initials} />
                        <div>
                          <p className="cl-client-name">{c.name}</p>
                          {c.contact?.tags?.length > 0 && (
                            <div className="cl-tag-row">
                              {c.contact.tags.slice(0, 3).map((t) => (
                                <span key={t} className="cl-tag"><Tag size={10} />{t}</span>
                              ))}
                            </div>
                          )}
                        </div>
                      </div>
                    </td>
                    <td>
                      {c.contact?.email && (
                        <p className="cl-cell-sub"><Mail size={12} /> {c.contact.email}</p>
                      )}
                      {c.contact?.phone && (
                        <p className="cl-cell-sub"><Phone size={12} /> {c.contact.phone}</p>
                      )}
                      {!c.contact?.email && !c.contact?.phone && (
                        <p className="cl-cell-sub muted">No contact info yet</p>
                      )}
                    </td>
                    <td>
                      <p className="cl-cell-primary">{c.bookings.length}</p>
                      <p className="cl-cell-sub">
                        {Object.entries(c.statusCounts).map(([s, n]) => `${n} ${s.toLowerCase()}`).join(", ") || "—"}
                      </p>
                    </td>
                    <td><p className="cl-cell-primary">{peso(c.totalRevenue)}</p></td>
                    <td>
                      <p className={`cl-cell-primary ${c.totalBalance > 0 ? "cl-balance-due" : ""}`}>
                        {c.totalBalance > 0 ? peso(c.totalBalance) : "Paid in full"}
                      </p>
                    </td>
                    <td><p className="cl-cell-sub">{c.lastDate || "—"}</p></td>
                    <td className="cl-row-arrow"><ChevronRight size={16} /></td>
                  </tr>
                ))}
                {filtered.length === 0 && (
                  <tr>
                    <td colSpan={7} className="cl-empty">
                      <p className="cl-empty-title">No clients match your search</p>
                      <p className="cl-empty-sub">Try a different name, email, or tag.</p>
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}

        <div className="cl-footer">
          <span>
            Showing <strong>{filtered.length}</strong> of <strong>{clients.length}</strong> clients
          </span>
        </div>
      </div>

      <ClientProfileModal
        open={modalOpen}
        client={selectedClient}
        onClose={closeProfile}
        onContactSaved={handleContactSaved}
        onOpenBooking={onOpenBooking}
      />
    </div>
  );
}