/**
 * @constitution-meta
 * @version: 1.0.0
 * @context: testing|components
 * @principles: Clarity Over Complexity, User Experience
 * @standards: React Testing Library best practices, accessibility testing
 * @last-updated: 2025-01-14
 */

import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { AccountForm } from '../../../components/forms/AccountForm';
import { Account } from '../../../types';

// Mock accounts for testing parent selection
const mockAccounts: Account[] = [
  {
    id: '1',
    code: '1000',
    name: 'Assets',
    account_type: 'asset',
    organization_id: 'org-1',
    is_active: true,
    created_at: '2023-01-01T00:00:00Z',
    updated_at: '2023-01-01T00:00:00Z'
  },
  {
    id: '2',
    code: '2000',
    name: 'Liabilities',
    account_type: 'liability',
    organization_id: 'org-1',
    is_active: true,
    created_at: '2023-01-01T00:00:00Z',
    updated_at: '2023-01-01T00:00:00Z'
  }
];

describe('AccountForm Component', () => {
  let mockOnSubmit: any;
  let mockOnCancel: any;

  beforeEach(() => {
    mockOnSubmit = jest.fn().mockResolvedValue(undefined);
    mockOnCancel = jest.fn();
    jest.clearAllMocks();
  });

  describe('Basic Rendering', () => {
    it('should render all form fields', () => {
      render(
        <AccountForm
          onSubmit={mockOnSubmit}
          onCancel={mockOnCancel}
        />
      );

      // Check for all required form fields
      expect(screen.getByLabelText(/account code/i)).toBeInTheDocument();
      expect(screen.getByLabelText(/account name/i)).toBeInTheDocument();
      expect(screen.getByLabelText(/account type/i)).toBeInTheDocument();
      expect(screen.getByLabelText(/georgian name/i)).toBeInTheDocument();
      expect(screen.getByLabelText(/description/i)).toBeInTheDocument();
      
      // Check for buttons
      expect(screen.getByRole('button', { name: /create account/i })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /cancel/i })).toBeInTheDocument();
    });

    it('should populate form when account prop is provided', () => {
      const existingAccount: Account = {
        id: '1',
        code: '1100',
        name: 'Cash',
        name_ka: 'ნაღდი ფული',
        account_type: 'asset',
        organization_id: 'org-1',
        is_active: true,
        created_at: '2023-01-01T00:00:00Z',
        updated_at: '2023-01-01T00:00:00Z'
      };

      render(
        <AccountForm
          account={existingAccount}
          onSubmit={mockOnSubmit}
          onCancel={mockOnCancel}
        />
      );

      expect(screen.getByDisplayValue('1100')).toBeInTheDocument();
      expect(screen.getByDisplayValue('Cash')).toBeInTheDocument();
      expect(screen.getByDisplayValue('ნაღდი ფული')).toBeInTheDocument();
      expect(screen.getByDisplayValue('asset')).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /update account/i })).toBeInTheDocument();
    });
  });

  describe('Form Validation', () => {
    it('should show validation errors for empty required fields', async () => {
      const user = userEvent.setup();
      
      render(
        <AccountForm
          onSubmit={mockOnSubmit}
          onCancel={mockOnCancel}
        />
      );

      // Try to submit without filling required fields
      await user.click(screen.getByRole('button', { name: /create account/i }));

      await waitFor(() => {
        expect(screen.getByText(/account code is required/i)).toBeInTheDocument();
        expect(screen.getByText(/account name is required/i)).toBeInTheDocument();
      });

      expect(mockOnSubmit).not.toHaveBeenCalled();
    });

    it('should validate account code uniqueness', async () => {
      const user = userEvent.setup();
      
      render(
        <AccountForm
          accounts={mockAccounts}
          onSubmit={mockOnSubmit}
          onCancel={mockOnCancel}
        />
      );

      // Enter a code that already exists
      await user.type(screen.getByLabelText(/account code/i), '1000');
      await user.type(screen.getByLabelText(/account name/i), 'Test Account');
      await user.click(screen.getByRole('button', { name: /create account/i }));

      await waitFor(() => {
        expect(screen.getByText(/account code must be unique/i)).toBeInTheDocument();
      });

      expect(mockOnSubmit).not.toHaveBeenCalled();
    });
  });

  describe('Account Type Selection', () => {
    it('should update normal balance when account type changes', async () => {
      const user = userEvent.setup();
      
      render(
        <AccountForm
          onSubmit={mockOnSubmit}
          onCancel={mockOnCancel}
        />
      );

      const accountTypeSelect = screen.getByLabelText(/account type/i);
      
      // Change to liability (should set normal balance to credit)
      await user.selectOptions(accountTypeSelect, 'liability');
      
      const normalBalanceSelect = screen.getByLabelText(/normal balance/i);
      expect(normalBalanceSelect).toHaveValue('credit');
    });

    it('should suggest account code prefix based on type', async () => {
      const user = userEvent.setup();
      
      render(
        <AccountForm
          onSubmit={mockOnSubmit}
          onCancel={mockOnCancel}
        />
      );

      const accountTypeSelect = screen.getByLabelText(/account type/i);
      const codeInput = screen.getByLabelText(/account code/i) as HTMLInputElement;
      
      // Change to expense (should suggest prefix 5)
      await user.selectOptions(accountTypeSelect, 'expense');
      
      // Should suggest code starting with 5
      expect(codeInput.value).toBe('5000');
    });
  });

  describe('Form Submission', () => {
    it('should submit form with valid data', async () => {
      const user = userEvent.setup();
      
      render(
        <AccountForm
          onSubmit={mockOnSubmit}
          onCancel={mockOnCancel}
        />
      );

      // Fill in valid form data
      await user.type(screen.getByLabelText(/account code/i), '1200');
      await user.type(screen.getByLabelText(/account name/i), 'Accounts Receivable');
      await user.selectOptions(screen.getByLabelText(/account type/i), 'asset');
      
      await user.click(screen.getByRole('button', { name: /create account/i }));

      await waitFor(() => {
        expect(mockOnSubmit).toHaveBeenCalledWith({
          code: '1200',
          name: 'Accounts Receivable',
          name_ka: '',
          account_type: 'asset',
          balance_sheet_category: 'current_assets',
          parent_id: '',
          normal_balance: 'debit',
          is_active: true,
          description: ''
        });
      });
    });

    it('should handle submission errors gracefully', async () => {
      const mockSubmitError = jest.fn().mockRejectedValue(new Error('Server error'));
      const user = userEvent.setup();
      
      render(
        <AccountForm
          onSubmit={mockSubmitError}
          onCancel={mockOnCancel}
        />
      );

      // Fill in valid form data
      await user.type(screen.getByLabelText(/account code/i), '1200');
      await user.type(screen.getByLabelText(/account name/i), 'Test Account');
      
      await user.click(screen.getByRole('button', { name: /create account/i }));

      await waitFor(() => {
        expect(screen.getByText(/failed to save account/i)).toBeInTheDocument();
      });
    });

    it('should call onCancel when cancel button is clicked', async () => {
      const user = userEvent.setup();
      
      render(
        <AccountForm
          onSubmit={mockOnSubmit}
          onCancel={mockOnCancel}
        />
      );

      await user.click(screen.getByRole('button', { name: /cancel/i }));
      
      expect(mockOnCancel).toHaveBeenCalledTimes(1);
    });
  });

  describe('Accessibility', () => {
    it('should have proper ARIA labels', () => {
      render(
        <AccountForm
          onSubmit={mockOnSubmit}
          onCancel={mockOnCancel}
        />
      );

      expect(screen.getByRole('form', { name: /account form/i })).toBeInTheDocument();
      expect(screen.getByLabelText(/account code.*required/i)).toBeInTheDocument();
      expect(screen.getByLabelText(/account name.*required/i)).toBeInTheDocument();
      expect(screen.getByLabelText(/account type.*required/i)).toBeInTheDocument();
    });

    it('should announce validation errors to screen readers', async () => {
      const user = userEvent.setup();
      
      render(
        <AccountForm
          onSubmit={mockOnSubmit}
          onCancel={mockOnCancel}
        />
      );

      await user.click(screen.getByRole('button', { name: /create account/i }));

      await waitFor(() => {
        const codeError = screen.getByRole('alert');
        expect(codeError).toHaveTextContent(/account code is required/i);
      });
    });
  });

  describe('Loading States', () => {
    it('should show loading indicator during submission', async () => {
      const slowSubmit = jest.fn(() => new Promise(resolve => setTimeout(resolve, 1000)));
      const user = userEvent.setup();
      
      render(
        <AccountForm
          onSubmit={slowSubmit}
          onCancel={mockOnCancel}
        />
      );

      // Fill form and submit
      await user.type(screen.getByLabelText(/account code/i), '1200');
      await user.type(screen.getByLabelText(/account name/i), 'Test Account');
      await user.click(screen.getByRole('button', { name: /create account/i }));

      // Should show loading state
      expect(screen.getByText(/saving.../i)).toBeInTheDocument();
    });

    it('should disable form inputs during loading', () => {
      render(
        <AccountForm
          onSubmit={mockOnSubmit}
          onCancel={mockOnCancel}
          loading={true}
        />
      );

      expect(screen.getByLabelText(/account code/i)).toBeDisabled();
      expect(screen.getByLabelText(/account name/i)).toBeDisabled();
      expect(screen.getByLabelText(/account type/i)).toBeDisabled();
    });
  });

  describe('Data Integrity', () => {
    it('should preserve form state during re-renders', async () => {
      const user = userEvent.setup();
      const { rerender } = render(
        <AccountForm
          onSubmit={mockOnSubmit}
          onCancel={mockOnCancel}
        />
      );

      // Fill some form data
      await user.type(screen.getByLabelText(/account code/i), '1200');
      await user.type(screen.getByLabelText(/account name/i), 'Test Account');

      // Re-render component
      rerender(
        <AccountForm
          onSubmit={mockOnSubmit}
          onCancel={mockOnCancel}
        />
      );

      // Form data should be preserved
      expect(screen.getByDisplayValue('1200')).toBeInTheDocument();
      expect(screen.getByDisplayValue('Test Account')).toBeInTheDocument();
    });

    it('should reset form when account prop changes', () => {
      const initialAccount: Account = {
        id: '1',
        code: '1100',
        name: 'Cash',
        account_type: 'asset',
        organization_id: 'org-1',
        is_active: true,
        created_at: '2023-01-01T00:00:00Z',
        updated_at: '2023-01-01T00:00:00Z'
      };

      const newAccount: Account = {
        id: '2',
        code: '2100',
        name: 'Accounts Payable',
        account_type: 'liability',
        organization_id: 'org-1',
        is_active: true,
        created_at: '2023-01-01T00:00:00Z',
        updated_at: '2023-01-01T00:00:00Z'
      };

      const { rerender } = render(
        <AccountForm
          account={initialAccount}
          onSubmit={mockOnSubmit}
          onCancel={mockOnCancel}
        />
      );

      expect(screen.getByDisplayValue('1100')).toBeInTheDocument();
      expect(screen.getByDisplayValue('Cash')).toBeInTheDocument();

      // Change account prop
      rerender(
        <AccountForm
          account={newAccount}
          onSubmit={mockOnSubmit}
          onCancel={mockOnCancel}
        />
      );

      // Form should update to new account
      expect(screen.getByDisplayValue('2100')).toBeInTheDocument();
      expect(screen.getByDisplayValue('Accounts Payable')).toBeInTheDocument();
    });
  });
});