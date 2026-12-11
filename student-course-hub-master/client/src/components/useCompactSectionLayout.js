import { useEffect, useState } from 'react';

export default function useCompactSectionLayout() {
    const [compact, setCompact] = useState(
        () => window.matchMedia?.('(max-width: 1199.98px)').matches ?? false
    );
    useEffect(() => {
        const query = window.matchMedia?.('(max-width: 1199.98px)');
        if (!query) return;
        const update = () => setCompact(query.matches);
        query.addEventListener('change', update);
        return () => query.removeEventListener('change', update);
    }, []);
    return compact;
}
