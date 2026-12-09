import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../../contexts/AuthContext';
import NotificationInbox from '../../../components/common/NotificationInbox';
import type { ReadFilterKey } from '../../../components/common/NotificationInbox';
import {
  deleteNotification,
  getNotifications,
  markNotificationRead,
} from '../../../lib/adminService';

interface AdminNotification {
  id: string;
  title: string;
  message: string;
  type: string;
  created_at: string;
  is_read: boolean;
}

const NotificationsPage: React.FC = () => {
  const { user, currentAuthUser } = useAuth();
  const navigate = useNavigate();
  const adminId = user?.id || currentAuthUser?.userId || '';

  const [notifications, setNotifications] = useState<AdminNotification[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [readFilter, setReadFilter] = useState<ReadFilterKey>('all');

  const loadNotifications = useCallback(async () => {
    if (!adminId) return;
    setLoading(true);
    setError(null);
    try {
      const { data, error: loadError } = await getNotifications(adminId);
      if (loadError) throw new Error(loadError);
      setNotifications((data || []) as AdminNotification[]);
    } catch (err) {
      console.error('Failed to load admin notifications:', err);
      setError('Failed to load notifications. Please try again.');
    } finally {
      setLoading(false);
    }
  }, [adminId]);

  useEffect(() => {
    if (!adminId) {
      navigate('/seller/login');
      return;
    }
    loadNotifications();
  }, [adminId, navigate, loadNotifications]);

  const handleMarkRead = async (id: string) => {
    setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, is_read: true } : n)));
    const { success } = await markNotificationRead(id);
    if (!success) await loadNotifications();
  };

  const handleMarkAllRead = async () => {
    const unread = notifications.filter((n) => !n.is_read);
    setNotifications((prev) => prev.map((n) => ({ ...n, is_read: true })));
    await Promise.all(unread.map((n) => markNotificationRead(n.id)));
  };

  const handleDelete = async (id: string) => {
    const { success } = await deleteNotification(id, adminId || undefined);
    if (success) setNotifications((prev) => prev.filter((n) => n.id !== id));
  };

  const handleItemClick = (id: string) => {
    const n = notifications.find((item) => item.id === id);
    if (!n || n.is_read) return;
    void handleMarkRead(id);
  };

  const unreadCount = notifications.filter((n) => !n.is_read).length;

  const filtered = useMemo(() => notifications.filter((n) => {
    if (readFilter === 'unread') return !n.is_read;
    if (readFilter === 'read') return n.is_read;
    return true;
  }), [notifications, readFilter]);

  const inboxItems = filtered.map((n) => ({
    id: n.id,
    type: n.type,
    title: n.title,
    message: n.message,
    createdAt: n.created_at,
    isRead: n.is_read,
  }));

  return (
    <NotificationInbox
      unreadCount={unreadCount}
      readFilter={readFilter}
      onReadFilterChange={setReadFilter}
      items={inboxItems}
      loading={loading}
      error={error}
      onRetry={loadNotifications}
      onRefresh={loadNotifications}
      onMarkAllRead={unreadCount > 0 ? handleMarkAllRead : undefined}
      onItemClick={handleItemClick}
      onItemDelete={handleDelete}
      emptyTitle="No admin notifications"
      emptyMessage="System alerts and platform updates will appear here."
    />
  );
};

export default NotificationsPage;
