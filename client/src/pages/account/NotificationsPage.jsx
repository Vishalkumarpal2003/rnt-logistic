import React, { useEffect, useState } from 'react';
import { Bell, CheckCheck } from 'lucide-react';
import axiosClient from '../../api/axiosClient';
import { formatDateTime } from '../../utils/formatters';
import { Button, Card } from '../../components/ui/UiPrimitives';

export default function NotificationsPage() {
  const [items, setItems] = useState([]);

  const load = () => {
    axiosClient.get('/admin/notifications').then(({ data }) => setItems(data.data || []));
  };

  useEffect(() => {
    load();
  }, []);

  const markAllRead = async () => {
    await axiosClient.patch('/admin/notifications/read-all');
    load();
  };

  return (
    <Card className="p-5 space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
          <Bell className="w-5 h-5 text-[#2874f0]" />
          Notifications
        </h2>
        <Button size="xs" variant="outline" onClick={markAllRead}>
          <CheckCheck className="w-3.5 h-3.5" /> Mark All Read
        </Button>
      </div>

      <div className="space-y-2">
        {items.map((n) => (
          <div
            key={n._id}
            className={`p-3.5 rounded-lg border text-xs ${
              n.isRead ? 'bg-white border-slate-200' : 'bg-blue-50/70 border-blue-200'
            }`}
          >
            <div className="flex justify-between font-bold text-slate-900">
              <span>{n.title}</span>
              <span className="text-slate-400 font-normal">{formatDateTime(n.createdAt)}</span>
            </div>
            <p className="text-slate-600 mt-1">{n.message}</p>
          </div>
        ))}
        {items.length === 0 && <div className="py-8 text-center text-xs text-slate-500">No notifications yet.</div>}
      </div>
    </Card>
  );
}
