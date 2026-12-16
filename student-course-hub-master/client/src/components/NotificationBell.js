import React, { useCallback, useEffect, useState } from 'react';
import { Dropdown } from 'react-bootstrap';
import { useNavigate } from 'react-router-dom';
import { notificationsAPI } from '../api/axiosClient';

const POLL_MS = 60000;
const ICONS = { WAITLIST_PROMOTED: '🎉', GRADE_POSTED: '📝', ANNOUNCEMENT: '📢', PAYMENT_RECEIVED: '✅',
    GRACE_WARNING: '⚠️', COURSE_CLOSED: '🔒' };

const timeAgo = (value) => {
    if (!value) return '';
    const minutes = Math.round((Date.now() - new Date(value).getTime()) / 60000);
    if (minutes < 1) return 'just now';
    if (minutes < 60) return `${minutes} min ago`;
    const hours = Math.round(minutes / 60);
    if (hours < 24) return `${hours} h ago`;
    return new Date(value).toLocaleDateString(undefined, { dateStyle: 'medium' });
};

/** 🔔 in the top bar: checks for new notifications every minute. Errors are silent. */
const NotificationBell = () => {
    const [items, setItems] = useState([]);
    const [unread, setUnread] = useState(0);
    const navigate = useNavigate();

    const refresh = useCallback(() => Promise.resolve()
        .then(() => notificationsAPI.list(10))
        .then((res) => {
            const data = res?.data?.data;
            if (!data) return;
            setItems(data.items || []);
            setUnread(data.unreadCount || 0);
        })
        .catch(() => { /* keep the last state */ }), []);

    useEffect(() => {
        refresh();
        const timer = setInterval(refresh, POLL_MS);
        return () => clearInterval(timer);
    }, [refresh]);

    const open = async (n) => {
        if (!n.read) {
            setItems((list) => list.map((x) => (x.id === n.id ? { ...x, read: true } : x)));
            setUnread((u) => Math.max(0, u - 1));
            try { await notificationsAPI.markRead(n.id); } catch { /* ignore */ }
        }
        if (n.link) navigate(n.link);
    };

    const markAll = async () => {
        setItems((list) => list.map((x) => ({ ...x, read: true })));
        setUnread(0);
        try { await notificationsAPI.markAllRead(); } catch { refresh(); }
    };

    const label = unread > 0 ? `Notifications, ${unread} unread` : 'Notifications';
    return (
        <Dropdown align="end" className="notification-bell">
            <Dropdown.Toggle variant="light" className="notification-toggle" aria-label={label}>
                <svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
                    <path d="M12 22C13.1 22 14 21.1 14 20H10C10 21.1 10.89 22 12 22ZM18 16V11C18 7.93 16.36 5.36 13.5 4.68V4C13.5 3.17 12.83 2.5 12 2.5C11.17 2.5 10.5 3.17 10.5 4V4.68C7.63 5.36 6 7.92 6 11V16L4 18V19H20V18L18 16Z" fill="currentColor"/>
                </svg>
                {unread > 0 && <span className="notification-badge" aria-hidden="true">{unread > 9 ? '9+' : unread}</span>}
            </Dropdown.Toggle>
            <Dropdown.Menu className="notification-menu">
                <div className="notification-menu-header">
                    <strong>Notifications</strong>
                    {unread > 0 && (
                        <button type="button" className="btn btn-link btn-sm p-0" onClick={markAll}>Mark all as read</button>
                    )}
                </div>
                {items.length === 0 ? (
                    <div className="notification-empty">No notifications yet</div>
                ) : items.map((n) => (
                    <Dropdown.Item key={n.id} as="button" onClick={() => open(n)}
                        className={`notification-item ${n.read ? '' : 'unread'}`}>
                        <span className="notification-icon" aria-hidden="true">{ICONS[n.type] || '🔔'}</span>
                        <span className="notification-body">
                            <span className="notification-title">{n.title}</span>
                            <span className="notification-message">{n.message}</span>
                            <span className="notification-time">{timeAgo(n.createdAt)}</span>
                        </span>
                    </Dropdown.Item>
                ))}
            </Dropdown.Menu>
        </Dropdown>
    );
};

export default NotificationBell;
