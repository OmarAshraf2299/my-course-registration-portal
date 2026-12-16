import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import SiteContentPage from './SiteContentPage';
import { contentAPI } from '../../api/axiosClient';

jest.mock('../../api/axiosClient', () => ({
    contentAPI: { get: jest.fn(), update: jest.fn() }
}));

const saved = {
    'login.heading': 'Welcome Back!', 'login.subtitle': 'Sub', 'login.feature1': 'Track Progress',
    'login.feature2': 'Manage Courses', 'login.feature3': 'Collaborate', 'register.heading': 'Start Your Journey',
    'register.subtitle': 'Join us', 'register.feature1': '10K+ Students', 'register.feature2': '500+ Courses',
    'register.feature3': '98% Satisfaction'
};

describe('SiteContentPage', () => {
    beforeEach(() => {
        contentAPI.get.mockResolvedValue({ data: { data: saved } });
        contentAPI.update.mockImplementation((values) => Promise.resolve({ data: { message: 'Site content saved', data: values } }));
    });

    test('savesEditedHeading', async () => {
        render(<SiteContentPage />);
        const heading = await screen.findByLabelText('Sign-in heading');
        expect(screen.getAllByRole('textbox')).toHaveLength(10);
        fireEvent.change(heading, { target: { value: 'Hello again' } });
        fireEvent.click(screen.getByRole('button', { name: /save changes/i }));
        await waitFor(() => expect(contentAPI.update).toHaveBeenCalled());
        expect(contentAPI.update.mock.calls[0][0]['login.heading']).toBe('Hello again');
        expect(await screen.findByText('Site content saved')).toBeInTheDocument();
    });

    test('previewUpdatesAsYouType', async () => {
        render(<SiteContentPage />);
        fireEvent.change(await screen.findByLabelText('Sign-in feature 2'), { target: { value: 'Plan Semesters' } });
        expect(screen.getByTestId('login-preview')).toHaveTextContent('Plan Semesters');
    });
});
