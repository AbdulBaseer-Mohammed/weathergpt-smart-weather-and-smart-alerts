import { useEffect, useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import {
  AlertOctagon,
  Calendar,
  Download,
  Plus,
  QrCode,
  RefreshCw,
  Share2,
  Sparkles,
  Users,
} from 'lucide-react';
import { monitoringApi, plannerApi, plansApi } from '../services/api';
import { useWeather } from '../context/WeatherContext';
import { EventWeatherCard } from '../components/EventWeatherCard';
import { RiskIndicator } from '../components/RiskIndicator';
import { TemperatureChart } from '../charts/TemperatureChart';

export function HostModePage() {
  const { activeLocation, weatherBundle, riskAnalysis, pushToast } = useWeather();
  const [plans, setPlans] = useState([]);
  const [guestsByPlan, setGuestsByPlan] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem('wg_host_guests') || '{}');
    } catch {
      return {};
    }
  });
  const [selectedPlan, setSelectedPlan] = useState(null);
  const [guestName, setGuestName] = useState('');
  const [guestContact, setGuestContact] = useState('');
  const [alts, setAlts] = useState(null);
  const [showCreate, setShowCreate] = useState(false);

  const [newEvent, setNewEvent] = useState({
    title: '',
    location_name: activeLocation || 'Hyderabad',
    planned_date: new Date(Date.now() + 2 * 86400000).toISOString().slice(0, 10),
    start_time: '17:00',
    duration_minutes: 240,
    category: 'Wedding',
  });

  const loadPlans = async () => {
    const rows = await plansApi.list();
    setPlans(rows);
    if (rows.length > 0 && !selectedPlan) {
      setSelectedPlan(rows[0]);
    }
  };

  useEffect(() => {
    loadPlans().catch(() => {});
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    localStorage.setItem('wg_host_guests', JSON.stringify(guestsByPlan));
  }, [guestsByPlan]);

  const handleCreateEvent = async (e) => {
    e.preventDefault();
    const created = await plansApi.create({
      ...newEvent,
      timezone: 'Asia/Kolkata',
      monitoring_enabled: true,
    });
    setShowCreate(false);
    setNewEvent((prev) => ({ ...prev, title: '' }));
    await loadPlans();
    setSelectedPlan(created);
    pushToast({ title: 'Host Event Created', message: `${created.title} monitoring started.`, severity: 'LOW' });
  };

  const addGuest = (e) => {
    e.preventDefault();
    if (!selectedPlan || !guestName.trim()) return;
    setGuestsByPlan((prev) => ({
      ...prev,
      [selectedPlan.id]: [
        ...(prev[selectedPlan.id] || []),
        { id: Date.now(), name: guestName.trim(), contact: guestContact.trim() || 'WhatsApp/QR' },
      ],
    }));
    setGuestName('');
    setGuestContact('');
  };

  const checkAlternatives = async (planId) => {
    const res = await plannerApi.alternativeTimes({ plan_id: planId });
    setAlts(res);
  };

  const downloadEventReport = (plan) => {
    const report = {
      generated_at: new Date().toISOString(),
      event: plan,
      guests_count: (guestsByPlan[plan.id] || []).length,
      current_risk: riskAnalysis,
    };
    const blob = new Blob([JSON.stringify(report, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `host-event-report-${plan.id}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const inviteUrl = selectedPlan
    ? `${window.location.origin}/weather/${encodeURIComponent(selectedPlan.location_name.toLowerCase())}?event=${encodeURIComponent(selectedPlan.title)}`
    : window.location.origin;

  const currentGuests = selectedPlan ? guestsByPlan[selectedPlan.id] || [] : [];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <span className="px-2.5 py-0.5 rounded-full bg-[#E9F7EF] text-[#21865B] text-[11px] font-bold">
            PROFESSIONAL HOST MODE
          </span>
          <h2 className="font-display text-2xl font-extrabold text-[#183A30] dark:text-white mt-1">
            Event Weather Command Center
          </h2>
          <p className="text-xs text-[#71827B] dark:text-slate-400">
            Manage events, guest QR invitations, live forecast risk, alternative windows, and event reports
          </p>
        </div>

        <button
          onClick={() => setShowCreate((s) => !s)}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#21865B] hover:bg-[#176645] text-white text-xs font-semibold shadow-sm"
        >
          <Plus className="w-4 h-4" /> Create Host Event
        </button>
      </div>

      {showCreate && (
        <form onSubmit={handleCreateEvent} className="wg-card rounded-3xl p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 text-xs">
          <input
            type="text"
            required
            placeholder="Event Name (e.g., Sangeet Reception)"
            value={newEvent.title}
            onChange={(e) => setNewEvent({ ...newEvent, title: e.target.value })}
            className="px-3 py-2 rounded-xl bg-[#F7FBF8] border border-[#D9EAE0] text-[#183A30]"
          />
          <input
            type="text"
            required
            value={newEvent.location_name}
            onChange={(e) => setNewEvent({ ...newEvent, location_name: e.target.value })}
            className="px-3 py-2 rounded-xl bg-[#F7FBF8] border border-[#D9EAE0] text-[#183A30]"
          />
          <input
            type="date"
            required
            value={newEvent.planned_date}
            onChange={(e) => setNewEvent({ ...newEvent, planned_date: e.target.value })}
            className="px-3 py-2 rounded-xl bg-[#F7FBF8] border border-[#D9EAE0] text-[#183A30]"
          />
          <input
            type="time"
            required
            value={newEvent.start_time}
            onChange={(e) => setNewEvent({ ...newEvent, start_time: e.target.value })}
            className="px-3 py-2 rounded-xl bg-[#F7FBF8] border border-[#D9EAE0] text-[#183A30]"
          />
          <button type="submit" className="px-4 py-2 rounded-xl bg-[#21865B] text-white font-semibold">
            Launch Event
          </button>
        </form>
      )}

      {/* Event Overview + Analytics */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="lg:col-span-2 space-y-4">
          <div className="wg-card rounded-3xl p-5">
            <h3 className="text-sm font-display font-bold text-[#183A30] dark:text-white mb-3 flex items-center gap-2">
              <Calendar className="w-4 h-4 text-[#21865B]" />
              Soft-Blue Forecast Trend ({activeLocation})
            </h3>
            <TemperatureChart hourly={weatherBundle?.hourly || []} />
          </div>

          <div className="space-y-3">
            {plans.map((p) => (
              <div
                key={p.id}
                onClick={() => setSelectedPlan(p)}
                className="cursor-pointer"
              >
                <EventWeatherCard
                  plan={p}
                  actions={
                    <div className="flex flex-wrap gap-1.5">
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          monitoringApi.start(p.id, true).then(loadPlans);
                        }}
                        className="px-2.5 py-1.5 rounded-xl bg-[#E9F7EF] text-[#21865B] text-xs font-semibold inline-flex items-center gap-1"
                      >
                        <RefreshCw className="w-3.5 h-3.5" /> Monitor
                      </button>
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          checkAlternatives(p.id);
                        }}
                        className="px-2.5 py-1.5 rounded-xl bg-[#EAF5FC] text-[#183A30] text-xs font-semibold inline-flex items-center gap-1"
                      >
                        <Sparkles className="w-3.5 h-3.5 text-[#21865B]" /> Alternatives
                      </button>
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          downloadEventReport(p);
                        }}
                        className="px-2.5 py-1.5 rounded-xl bg-white border border-[#D9EAE0] text-[#183A30] text-xs font-semibold inline-flex items-center gap-1"
                      >
                        <Download className="w-3.5 h-3.5" /> Report
                      </button>
                    </div>
                  }
                />
              </div>
            ))}
          </div>
        </div>

        {/* Right Column: Guest Management + QR Invite + Emergency Summary */}
        <div className="space-y-4">
          {riskAnalysis && (
            <RiskIndicator
              level={riskAnalysis.overall_level}
              score={riskAnalysis.overall_score}
              label={`Event Area Risk (${activeLocation})`}
              explanation="Advisory forecast score for organizer planning."
            />
          )}

          {selectedPlan && (
            <div className="wg-card rounded-3xl p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-display font-bold text-[#183A30] dark:text-white flex items-center gap-2">
                  <QrCode className="w-4 h-4 text-[#21865B]" />
                  QR Invitation — {selectedPlan.title}
                </h3>
              </div>

              <div className="flex justify-center p-4 rounded-2xl bg-[#F7FBF8] border border-[#D9EAE0]">
                <QRCodeSVG value={inviteUrl} size={132} fgColor="#183A30" bgColor="#F7FBF8" />
              </div>

              <a
                href={`https://wa.me/?text=${encodeURIComponent(`You're invited to ${selectedPlan.title} in ${selectedPlan.location_name} on ${selectedPlan.planned_date} at ${selectedPlan.start_time}. Live weather & details: ${inviteUrl}`)}`}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full py-2 rounded-xl bg-[#21865B] hover:bg-[#176645] text-white text-xs font-semibold flex items-center justify-center gap-1.5"
              >
                <Share2 className="w-3.5 h-3.5" /> Share Invite on WhatsApp
              </a>

              <div className="border-t border-[#D9EAE0] pt-3 space-y-2.5">
                <h4 className="text-xs font-bold text-[#183A30] dark:text-white flex items-center gap-1.5">
                  <Users className="w-3.5 h-3.5 text-[#21865B]" /> Guest Management ({currentGuests.length})
                </h4>
                <form onSubmit={addGuest} className="flex gap-1.5 text-xs">
                  <input
                    type="text"
                    placeholder="Guest name"
                    value={guestName}
                    onChange={(e) => setGuestName(e.target.value)}
                    className="flex-1 px-2.5 py-1.5 rounded-lg bg-[#F7FBF8] border border-[#D9EAE0] text-[#183A30]"
                  />
                  <button type="submit" className="px-3 py-1.5 rounded-lg bg-[#21865B] text-white font-semibold">
                    Add
                  </button>
                </form>
                <div className="space-y-1 max-h-32 overflow-y-auto">
                  {currentGuests.map((g) => (
                    <div key={g.id} className="text-xs flex justify-between px-2 py-1 rounded-lg bg-[#F7FBF8]">
                      <span className="font-medium text-[#183A30]">{g.name}</span>
                      <span className="text-[#71827B]">{g.contact}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {alts?.forecast_available && (
            <div className="wg-card rounded-3xl p-5 space-y-2 text-xs">
              <h4 className="font-bold text-[#183A30] dark:text-white">Best Alternative Time Slots</h4>
              {alts.alternatives?.slice(0, 3).map((a, idx) => (
                <div key={idx} className="rounded-xl bg-[#F7FBF8] border border-[#D9EAE0] p-2.5">
                  <p className="font-bold text-[#21865B]">
                    {a.start_time}–{a.end_time} ({a.risk_level})
                  </p>
                  <p className="text-[#71827B]">{a.comparison_note}</p>
                </div>
              ))}
            </div>
          )}

          <div className="wg-card rounded-3xl p-4 bg-[#EAF5FC]/70 border-[#75C8EA]/40 text-xs flex items-start gap-2.5">
            <AlertOctagon className="w-4 h-4 text-[#21865B] shrink-0 mt-0.5" />
            <p className="text-[#183A30]">
              Emergency Planning Tip: Keep a covered backup hall ready if rain probability crosses 50% within 24 hours of your event.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
