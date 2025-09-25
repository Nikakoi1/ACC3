/**
 * @constitution-meta
 * @version: 1.0.0
 * @context: frontend
 * @principles: ["clarity-over-complexity", "data-reliability"]
 * @standards: ["wcag-aa-accessibility", "component-documentation"]
 * @last-updated: 2025-09-23
 */

import React from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { AccountForm } from '@/components/forms/AccountForm';

function deferred<T = unknown>() {
  let resolve!: (v: T | PromiseLike<T>) => void;
  let reject!: (e?: any) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res; reject = rej;
  });
  return { promise, resolve, reject };
}

describe('AccountForm accessibility and error handling', () => {
  test('focus moves to first invalid field and aria-required is set', async () => {
    const onSubmit = jest.fn().mockResolvedValue(undefined);
    const onCancel = jest.fn();
    render(
      <AccountForm onSubmit={onSubmit} onCancel={onCancel} parentAccounts={[]} />
    );

    // Submit with empty fields
    const saveButton = screen.getByRole('button', { name: /save/i });
    await userEvent.click(saveButton);

    // Focus should be on Account Code (first invalid)
    const codeInput = screen.getByLabelText(/account code/i);
    expect(document.activeElement).toBe(codeInput);
    expect(codeInput).toHaveAttribute('aria-required', 'true');

    const nameInput = screen.getByLabelText(/account name/i);
    expect(nameInput).toHaveAttribute('aria-required', 'true');
  });

  test('form reports aria-busy during async submit and clears after', async () => {
    const d = deferred<void>();
    const onSubmit = jest.fn().mockReturnValue(d.promise);
    const onCancel = jest.fn();
    render(
      <AccountForm onSubmit={onSubmit} onCancel={onCancel} parentAccounts={[]} />
    );

    // Fill valid inputs
    await userEvent.type(screen.getByLabelText(/account code/i), '1001');
    await userEvent.type(screen.getByLabelText(/account name/i), 'Cash');

    const form = screen.getByRole('form', { name: /account form/i });
    const saveButton = screen.getByRole('button', { name: /save/i });
    await userEvent.click(saveButton);

    // While pending, aria-busy should be true
    expect(form).toHaveAttribute('aria-busy', 'true');

    // Resolve submit
    d.resolve();
    await waitFor(() => expect(onSubmit).toHaveBeenCalled());
    await waitFor(() => expect(form).toHaveAttribute('aria-busy', 'false'));
  });

  test('submit error shows alert with message', async () => {
    const onSubmit = jest.fn().mockRejectedValue(new Error('Server down'));
    const onCancel = jest.fn();
    render(
      <AccountForm onSubmit={onSubmit} onCancel={onCancel} parentAccounts={[]} />
    );

    await userEvent.type(screen.getByLabelText(/account code/i), '1001');
    await userEvent.type(screen.getByLabelText(/account name/i), 'Cash');
    await userEvent.click(screen.getByRole('button', { name: /save/i }));

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent(/failed to save account/i);
  });
});
