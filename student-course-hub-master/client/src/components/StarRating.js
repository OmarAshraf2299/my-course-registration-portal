import React from 'react';

const STARS = [1, 2, 3, 4, 5];
export const formatRating = (value) => (value == null ? null : Math.round(value * 10) / 10);

/** Five-star input (radio buttons, so it works with the keyboard), or a read-only display. */
const StarRating = ({ value = 0, onChange, readOnly = false, size = 'md' }) => {
    if (readOnly) {
        const shown = formatRating(value) || 0;
        return (
            <span className={`star-rating star-rating-${size} read-only`} role="img" aria-label={`Rated ${shown} out of 5`}>
                {STARS.map((n) => (
                    <span key={n} aria-hidden="true" className={n <= Math.round(shown) ? 'on' : ''}>★</span>
                ))}
            </span>
        );
    }
    return (
        <div className={`star-rating star-rating-${size}`} role="radiogroup" aria-label="Rating">
            {STARS.map((n) => (
                <label key={n} className={n <= value ? 'on' : ''}>
                    <input type="radio" name="star-rating" value={n} checked={value === n}
                        aria-label={`${n} ${n === 1 ? 'star' : 'stars'}`} onChange={() => onChange?.(n)} />
                    <span aria-hidden="true">★</span>
                </label>
            ))}
        </div>
    );
};

/** "★ 4.5 (2)" on Browse, or "No reviews yet". */
export const RatingSummary = ({ average, count }) => {
    if (!count) return <span className="rating-summary text-muted small">No reviews yet</span>;
    const avg = formatRating(average);
    return (
        <span className="rating-summary small" role="img"
            aria-label={`Rated ${avg} out of 5 from ${count} ${count === 1 ? 'review' : 'reviews'}`}>
            <span aria-hidden="true"><span className="rating-star">★</span> {avg} ({count})</span>
        </span>
    );
};

export default StarRating;
