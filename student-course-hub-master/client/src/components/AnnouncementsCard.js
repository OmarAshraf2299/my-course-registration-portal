import React, { useEffect, useState } from 'react';
import { Card } from 'react-bootstrap';
import { announcementsAPI } from '../api/axiosClient';
import { formatDateTime } from '../pages/admin/AnnouncementsPage';

/** Active announcements for the signed-in user's role; renders nothing when there are none. */
const AnnouncementsCard = () => {
    const [items, setItems] = useState([]);

    useEffect(() => {
        let alive = true;
        Promise.resolve().then(() => announcementsAPI.getActive())
            .then((res) => { if (alive) setItems(res?.data?.data || []); })
            .catch(() => { /* the dashboard works without it */ });
        return () => { alive = false; };
    }, []);

    if (items.length === 0) return null;
    return (
        <Card className="announcements-card mb-4">
            <Card.Body>
                <h5 className="announcements-title">📢 Announcements</h5>
                <ul className="announcements-list">
                    {items.map((a) => (
                        <li key={a.id}>
                            <div className="d-flex justify-content-between flex-wrap gap-2">
                                <strong>{a.title}</strong>
                                {a.createdAt && <span className="text-muted small">{formatDateTime(a.createdAt)}</span>}
                            </div>
                            <p className="mb-0">{a.message}</p>
                        </li>
                    ))}
                </ul>
            </Card.Body>
        </Card>
    );
};

export default AnnouncementsCard;
