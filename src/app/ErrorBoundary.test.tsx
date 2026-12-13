import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { ErrorBoundary } from './ErrorBoundary';

function Broken(): never {
  throw new Error('холст не нарисовался');
}

describe('ErrorBoundary', () => {
  it('shows what broke and a way back instead of a blank page', () => {
    const quiet = vi.spyOn(console, 'error').mockImplementation(() => {});
    render(
      <ErrorBoundary>
        <Broken />
      </ErrorBoundary>,
    );
    expect(screen.getByRole('alert')).toHaveTextContent('Что-то сломалось');
    expect(screen.getByText('холст не нарисовался')).toBeTruthy();
    expect(screen.getByRole('link', { name: 'К списку досок' })).toBeTruthy();
    quiet.mockRestore();
  });
});
