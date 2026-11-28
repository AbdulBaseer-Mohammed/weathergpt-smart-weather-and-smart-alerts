import { useCallback, useEffect, useState } from 'react';
import { Bell, Check, RefreshCw } from 'lucide-react';
import { channelsNotificationsApi, notificationsV2Api } from '../services/api';
import { RiskBadge } from './RiskBadge';

export function NotificationCenterPanel() {
  const [data, setData] = useState({ notifications: [], total_count: 0, unread_count: 0 });
  const [loading, setLoading] = useState(true);

  const loadHistory = useCallback(async () => {
    setLoading(true);
    try {
      const res = await channelsNotificationsApi.history(50);
      setData(res);
    } catch {
      // handled gracefully
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadHistory();
  }, [loadHistory]);

  const handleMarkRead = async (id) => {
    try {
      await notificationsV2Api.markRead(id);
      setData((prev) => ({
        ...prev,
        unread_count: Math.max(0, prev.unread_count - 1),
        notifications: prev.notifications.map((n) => (n.id === id ? { ...n, is_read: true } : n)),
      }));
    } catch {
      // ignore
    }
  };

  return (
    <div className="wg-card rounded-3xl p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Bell className="w-4 h-4 text-[#21865B]" />
          <h3 className="text-sm font-display font-bold text-[#183A30] dark:text-white">
            Notification Center ({data.total_count})
          </h3>
          {data.unread_count > 0 && (
            <span className="px-2 py-0.5 rounded-full bg-[#21865B] text-white text-[11px] font-bold">
              {data.unread_count} Unread
            </span>
          )}
        </div>

        <button
          type="button"
          onClick={loadHistory}
          disabled={loading}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white border border-[#DCE9DF] text-xs font-semibold text-[#183A30]"
        >
          <RefreshCw className={`w-3.5 h-3.5 text-[#21865B] ${loading ? 'animate-spin' : ''}`} />
          Refresh
        </button>
      </div>

      {data.notifications.length === 0 ? (
        <p className="text-xs text-[#53675D]">
          No WhatsApp, SMS, push, or in-app notifications dispatched yet.
        </p>
      ) : (
        <div className="space-y-2.5 max-h-96 overflow-y-auto">
          {data.notifications.map((item) => (
            <div
              key={item.id}
              className={`rounded-2xl border p-3.5 text-xs space-y-2 ${
                item.is_read
                  ? 'bg-[#F5FAF6] border-[#DCE9DF]'
                  : 'bg-white border-[#21865B]/45 shadow-sm'
              }`}
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="space-y-0.5 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-bold text-[#183A30]">{item.title}</span>
                    <RiskBadge level={item.severity} />
                    {!item.is_read && (
                      <span className="px-2 py-0.5 rounded-full bg-[#EAF5FC] text-[#183A30] font-bold text-[10px]">
                        Unread
                      </span>
                    )}
                  </div>
                  <p className="text-[11px] text-[#53675D]">
                    {item.location} • {item.category} • {new Date(item.sent_at).toLocaleString()}
                  </p>
                </div>

                {!item.is_read && (
                  <button
                    type="button"
                    onClick={() => handleMarkRead(item.id)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#E9F7EF] text-[#21865B] font-bold text-[11px]"
                  >
                    <Check className="w-3 h-3" /> Mark Read
                  </button>
                )}
              </div>

              <p className="text-[#30483C] leading-relaxed">{item.message}</p>

              {/* Channel Delivery Breakdown */}
              <div className="flex flex-wrap gap-1.5 pt-1">
                {(item.deliveries && item.deliveries.length > 0
                  ? item.deliveries
                  : [{ channel: item.channel, status: item.delivery_status }]
                ).map((d, idx) => (
                  <span
                    key={`${item.id}-${d.channel}-${idx}`}
                    className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                      d.status === 'delivered' || d.status === 'read' || d.status === 'sent'
                        ? 'bg-[#E9F7EF] text-[#21865B] border-[#BFE6D0]'
                        : d.status === 'failed'
                        ? 'bg-rose-50 text-rose-700 border-rose-200'
                        : 'bg-slate-100 text-slate-600 border-slate-200'
                    }`}
                  >
                    {d.channel.toUpperCase()}: {d.status}
                  </span>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
