import { useEffect, useState } from 'react';
import { publicAPI } from '../api/axiosClient';

/** Shown until the server answers, and for any key the server leaves out or cannot send. */
export const DEFAULT_CONTENT = {
    'login.heading': 'Welcome Back!',
    'login.subtitle': 'Access your courses, track your progress, and achieve your academic goals.',
    'login.feature1': 'Track Progress',
    'login.feature2': 'Manage Courses',
    'login.feature3': 'Collaborate',
    'register.heading': 'Start Your Journey',
    'register.subtitle': 'Join thousands of students and instructors on their path to success.',
    'register.feature1': '10K+ Students',
    'register.feature2': '500+ Courses',
    'register.feature3': '98% Satisfaction',
};

/** Splits "10K+ Students" into { value: '10K+', label: 'Students' } at the first space. */
export const splitStat = (text) => {
    const i = (text || '').indexOf(' ');
    return i < 0 ? { value: text || '', label: '' } : { value: text.slice(0, i), label: text.slice(i + 1) };
};

/** Admin-editable sign-in/sign-up text, with a per-key fallback to the defaults. */
export default function useSiteContent() {
    const [content, setContent] = useState(DEFAULT_CONTENT);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        let alive = true;
        Promise.resolve()
            .then(() => publicAPI.getSiteContent())
            .then((res) => {
                if (!alive) return;
                const fetched = res?.data?.data || {};
                const clean = Object.fromEntries(Object.entries(fetched)
                    .filter(([k, v]) => k in DEFAULT_CONTENT && typeof v === 'string' && v.trim() !== ''));
                setContent({ ...DEFAULT_CONTENT, ...clean });
            })
            .catch(() => { /* keep the defaults */ })
            .finally(() => { if (alive) setLoading(false); });
        return () => { alive = false; };
    }, []);

    return { content, loading };
}
