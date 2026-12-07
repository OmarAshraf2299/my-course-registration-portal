import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import App from './App';
import { AuthProvider } from './context/AuthContext';

// Avoid loading the real axios client (ESM) in Jest; no network calls in this smoke test.
jest.mock('./api/axiosClient', () => new Proxy({}, {
  get: (_target, prop) => (prop === '__esModule' ? false : new Proxy({}, { get: () => jest.fn() })),
}));

const renderAt = (path) => render(
  <MemoryRouter initialEntries={[path]}>
    <AuthProvider>
      <App />
    </AuthProvider>
  </MemoryRouter>
);

beforeEach(() => localStorage.clear());

test('root path redirects to the login page', async () => {
  renderAt('/');
  expect(await screen.findByText('Welcome Back!')).toBeInTheDocument();
});

test('protected routes redirect unauthenticated users to login', async () => {
  renderAt('/admin');
  expect(await screen.findByText('Welcome Back!')).toBeInTheDocument();
});
