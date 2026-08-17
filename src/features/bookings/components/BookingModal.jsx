import React, { useState, useEffect } from "react";
import { X, Plus, Trash2 } from "lucide-react";
import { supabase } from "../../supabase/SupabaseClient";
const SERVICE_OPTIONS = ["Photo Coverage", "Photo Booth", "Video Coverage", "Video Booth"];
const STATUS_OPTIONS = ["Pending", "Confirmed", "Completed", "Cancelled"];

const emptyService = () => ({
    type: "Photo Coverage",
    price: "",
    time: "",
    staff: "",
    status: "Pending",
});

const initialsFromName = (name) =>
    name
        .trim()
        .split(/\s+/)
        .slice(0, 2)
        .map((w) => w[0]?.toUpperCase() || "")
        .join("") || "??";

/**
 * booking = null -> create mode
 * booking = {...} -> edit mode, pre-filled
 */
export default function BookingModal({ open, booking, onClose, onSave, saving }) {
    const [client, setClient] = useState("");
    const [rsNo, setRsNo] = useState("");
    const [date, setDate] = useState("");
    const [balance, setBalance] = useState("");
    const [overallStatus, setOverallStatus] = useState("Pending");
    const [services, setServices] = useState([emptyService()]);
    const [error, setError] = useState("");
// --- Add these near the top of BookingModal, alongside your other state ---
const [teamMembers, setTeamMembers] = useState([]);

useEffect(() => {
  const fetchTeamMembers = async () => {
    const { data, error } = await supabase
      .from("teams")
      .select("id, name, role, status")
      .eq("status", "Active") // only show people who can actually be assigned
      .order("name", { ascending: true });
    if (!error) setTeamMembers(data || []);
  };
  fetchTeamMembers();
}, []);

// --- Generates 30-min interval time options, e.g. "6:00 AM" ... "11:30 PM" ---
const TIME_OPTIONS = (() => {
  const options = [];
  for (let h = 6; h <= 23; h++) {
    for (const m of [0, 30]) {
      const period = h < 12 ? "AM" : "PM";
      const hour12 = h % 12 === 0 ? 12 : h % 12;
      options.push(`${hour12}:${m === 0 ? "00" : "30"} ${period}`);
    }
  }
  return options;
})();
    useEffect(() => {
        if (!open) return;
        if (booking) {
            setClient(booking.client || "");
            setRsNo(booking.rs_no || "");
            setDate(booking.date || "");
            setBalance(booking.balance ?? "");
            setOverallStatus(booking.overall_status || "Pending");
            setServices(
                booking.services?.length
                    ? booking.services.map((s) => ({ ...s, price: String(s.price) }))
                    : [emptyService()]
            );
        } else {
            setClient("");
            setRsNo("");
            setDate("");
            setBalance("");
            setOverallStatus("Pending");
            setServices([emptyService()]);
        }
        setError("");
    }, [open, booking]);

    if (!open) return null;

    const updateService = (idx, field, value) => {
        setServices((prev) => prev.map((s, i) => (i === idx ? { ...s, [field]: value } : s)));
    };

    const addService = () => setServices((prev) => [...prev, emptyService()]);
    const removeService = (idx) => setServices((prev) => prev.filter((_, i) => i !== idx));

    const handleSubmit = (e) => {
        e.preventDefault();
        if (!client.trim()) return setError("Client name is required.");
        if (!date) return setError("Date is required.");
        if (services.some((s) => !s.price || isNaN(Number(s.price)))) {
            return setError("Every service line needs a valid price.");
        }

        onSave({
            client: client.trim(),
            initials: initialsFromName(client),
            rs_no: rsNo.trim(),
            date,
            balance: Number(balance) || 0,
            overall_status: overallStatus,
            services: services.map((s) => ({ ...s, price: Number(s.price) })),
        });
    };

    return (
        <div className="bk-modal-overlay" onClick={onClose}>
            <div className="bk-modal" onClick={(e) => e.stopPropagation()}>
                <div className="bk-modal-header">
                    <h2>{booking ? "Edit booking" : "New booking"}</h2>
                    <button className="bk-modal-close" onClick={onClose}>
                        <X size={18} />
                    </button>
                </div>

                <form onSubmit={handleSubmit} className="bk-modal-body">
                    {error && <div className="bk-modal-error">{error}</div>}

                    <div className="bk-form-grid">
                        <label className="bk-field">
                            <span>Client name</span>
                            <input value={client} onChange={(e) => setClient(e.target.value)} placeholder="e.g. Marielle Espiritu Lingo" />
                        </label>
                        <label className="bk-field">
                            <span>Reservation #</span>
                            <input value={rsNo} onChange={(e) => setRsNo(e.target.value)} placeholder="e.g. 3798" />
                        </label>
                        <label className="bk-field">
                            <span>Date</span>
                            <input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
                        </label>
                        <label className="bk-field">
                            <span>Balance (₱)</span>
                            <input type="number" min="0" value={balance} onChange={(e) => setBalance(e.target.value)} placeholder="0" />
                        </label>
                        <label className="bk-field">
                            <span>Overall status</span>
                            <select value={overallStatus} onChange={(e) => setOverallStatus(e.target.value)}>
                                {STATUS_OPTIONS.map((s) => (
                                    <option key={s} value={s}>{s}</option>
                                ))}
                            </select>
                        </label>
                    </div>

<div className="bk-services-editor">
    <div className="bk-services-editor-head">
        <span>Service lines</span>
        <button type="button" className="btn-filter" onClick={addService}>
            <Plus size={14} /> Add service
        </button>
    </div>

    {services.map((s, idx) => (
        <div key={idx} className="bk-service-row-editor">
            <select value={s.type} onChange={(e) => updateService(idx, "type", e.target.value)}>
                {SERVICE_OPTIONS.map((opt) => (
                    <option key={opt} value={opt}>{opt}</option>
                ))}
            </select>

            <select value={s.staff} onChange={(e) => updateService(idx, "staff", e.target.value)}>
                <option value="">Unassigned</option>
                {teamMembers.map((member) => (
                    <option key={member.id} value={member.name}>
                        {member.name} — {member.role}
                    </option>
                ))}
            </select>

            <select value={s.time} onChange={(e) => updateService(idx, "time", e.target.value)}>
                <option value="">Select time</option>
                {TIME_OPTIONS.map((t) => (
                    <option key={t} value={t}>{t}</option>
                ))}
            </select>

            <input
                type="number"
                min="0"
                placeholder="Price"
                value={s.price}
                onChange={(e) => updateService(idx, "price", e.target.value)}
            />
            <select value={s.status} onChange={(e) => updateService(idx, "status", e.target.value)}>
                {STATUS_OPTIONS.map((opt) => (
                    <option key={opt} value={opt}>{opt}</option>
                ))}
            </select>
            <button
                type="button"
                className="bk-remove-service"
                onClick={() => removeService(idx)}
                disabled={services.length === 1}
                title={services.length === 1 ? "At least one service is required" : "Remove"}
            >
                <Trash2 size={14} />
            </button>
        </div>
    ))}
</div>

                    <div className="bk-modal-footer">
                        <button type="button" className="btn btn-secondary" onClick={onClose}>
                            Cancel
                        </button>
                        <button type="submit" className="btn btn-primary" disabled={saving}>
                            {saving ? "Saving…" : booking ? "Save changes" : "Create booking"}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
}