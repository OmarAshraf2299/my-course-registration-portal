import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import StarRating from './StarRating';

describe('StarRating', () => {
    test('starRatingSelects', () => {
        const onChange = jest.fn();
        render(<StarRating value={2} onChange={onChange} />);
        expect(screen.getAllByRole('radio')).toHaveLength(5);
        expect(screen.getByRole('radio', { name: '2 stars' })).toBeChecked();
        fireEvent.click(screen.getByRole('radio', { name: '4 stars' }));
        expect(onChange).toHaveBeenCalledWith(4);
    });

    test('readOnlyShowsTextEquivalent', () => {
        render(<StarRating value={4.5} readOnly />);
        expect(screen.getByLabelText('Rated 4.5 out of 5')).toBeInTheDocument();
        expect(screen.queryByRole('radio')).toBeNull();
    });
});
