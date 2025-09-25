/**
 * @constitution-meta
 * @version: 1.0.0
 * @context: testing|components
 * @principles: Clarity Over Complexity, User Experience
 * @standards: React Testing Library best practices, accessibility testing
 * @last-updated: 2025-09-22
 */

import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { AccountForm } from '../../../components/forms/AccountForm';

// Mock the UI components
jest.mock('../../../components/ui/button', () => ({
  Button: ({ children, onClick, disabled, ...props }: any) => (
    <button onClick={onClick} disabled={disabled} {...props}>
      {children}
    </button>
  )
}));

jest.mock('../../../components/ui/input', () => ({
  Input: React.forwardRef(({ ...props }: any, ref: any) => (
    <input ref={ref} {...props} />
  ))
}));

jest.mock('../../../components/ui/label', () => ({
  Label: ({ children, htmlFor }: any) => (
    <label htmlFor={htmlFor}>{children}</label>
  )
}));

// Mock Radix UI Select
jest.mock('@radix-ui/react-select', () => ({
  Root: ({ children, value, onValueChange }: any) => (
    <div data-testid="select-root">{children}</div>
  ),
  Trigger: ({ children, ...props }: any) => (
    <button data-testid="select-trigger" {...props}>
      {children}
    </button>
  ),
  Content: ({ children }: any) => (
    <div data-testid="select-content">{children}</div>
  ),
  Item: ({ children, value, onSelect }: any) => (
    <div 
      data-testid={`select-item-${value}`}
      onClick={() => onSelect?.(value)}
      role="option"
    >
      {children}
    </div>
  ),
  Value: ({ placeholder, children }: any) => (
    <span>{children || placeholder}</span>
  ),
  Viewport: ({ children }: any) => <div>{children}</div>,
  Group: ({ children }: any) => <div>{children}</div>,
  Label: ({ children }: any) => <span>{children}</span>
}));

// Mock Lucide React icons
jest.mock('lucide-react', () => ({
  ChevronDown: () => <span data-testid="chevron-down">▼</span>,
  Check: () => <span data-testid="check">✓</span>
}));

describe('AccountForm Component', () => {
  const mockOnSubmit: any = jest.fn();
  const mockOnCancel: any = jest.fn();

  const mockParentAccounts = [
    {
      id: '1',
      code: '1000',
      name: 'Assets',
      account_type: 'asset' as const,
      normal_balance: 'debit' as const,
      is_active: true,
      allows_posting: false,
      organization_id: 'org-1',
      created_at: '2023-01-01T00:00:00Z',
      updated_at: '2023-01-01T00:00:00Z'
    },
    {
      id: '2',
      code: '2000',
      name: 'Liabilities',
      account_type: 'liability' as const,
      normal_balance: 'credit' as const,
      is_active: true,
      allows_posting: false,
      organization_id: 'org-1',
      created_at: '2023-01-01T00:00:00Z',
      updated_at: '2023-01-01T00:00:00Z'
    }
  ];

  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('Rendering', () => {
    it('should render form fields correctly', () => {
      render(
        <AccountForm
          onSubmit={mockOnSubmit}
          onCancel={mockOnCancel}
          parentAccounts={mockParentAccounts}
        />
      );

      // Check for essential form fields
      expect(screen.getByLabelText(/account code/i)).toBeInTheDocument();
      expect(screen.getByLabelText(/account name/i)).toBeInTheDocument();
      expect(screen.getByLabelText(/account type/i)).toBeInTheDocument();
      expect(screen.getByText(/save/i)).toBeInTheDocument();
      expect(screen.getByText(/cancel/i)).toBeInTheDocument();
    });

    it('should render with existing account data', () => {
      const existingAccount = {
        id: '123',
        code: '1100',
        name: 'Cash',
        name_ka: 'ნაღდი ფული',
        account_type: 'asset' as const,
        normal_balance: 'debit' as const,
        is_active: true,
        allows_posting: true,
        organization_id: 'org-1',
        created_at: '2023-01-01T00:00:00Z',
        updated_at: '2023-01-01T00:00:00Z'
      };

      render(
        <AccountForm
          account={existingAccount}
          onSubmit={mockOnSubmit}
          onCancel={mockOnCancel}
          parentAccounts={mockParentAccounts}
        />
      );

      expect(screen.getByDisplayValue('1100')).toBeInTheDocument();
      expect(screen.getByDisplayValue('Cash')).toBeInTheDocument();
      expect(screen.getByDisplayValue('ნაღდი ფული')).toBeInTheDocument();
    });

    it('should disable submit button when loading', () => {
      render(
        <AccountForm
          onSubmit={mockOnSubmit}
          onCancel={mockOnCancel}
          isLoading={true}
        />
      );

      const submitButton = screen.getByRole('button', { name: /save/i });
      expect(submitButton).toBeDisabled();
    });
  });

  describe('Form Validation', () => {
    it('should show validation errors for required fields', async () => {
      const user = userEvent.setup();
      
      render(
        <AccountForm
          onSubmit={mockOnSubmit}
          onCancel={mockOnCancel}
        />
      );

      const submitButton = screen.getByRole('button', { name: /save/i });
      await user.click(submitButton);

      await waitFor(() => {
        expect(screen.getByText(/account code is required/i)).toBeInTheDocument();
        expect(screen.getByText(/account name is required/i)).toBeInTheDocument();
      });

      expect(mockOnSubmit).not.toHaveBeenCalled();
    });

    it('should validate account code format', async () => {
      const user = userEvent.setup();
      
      render(
        <AccountForm
          onSubmit={mockOnSubmit}
          onCancel={mockOnCancel}
        />
      );

      const codeInput = screen.getByLabelText(/account code/i);
      await user.type(codeInput, 'invalid-code!');

      const submitButton = screen.getByRole('button', { name: /save/i });
      await user.click(submitButton);

      await waitFor(() => {
        expect(screen.getByText(/invalid account code format/i)).toBeInTheDocument();
      });
    });

    it('should validate account code uniqueness', async () => {
      const user = userEvent.setup();
      
      render(
        <AccountForm
          onSubmit={mockOnSubmit}
          onCancel={mockOnCancel}
          parentAccounts={mockParentAccounts}
        />
      );

      const codeInput = screen.getByLabelText(/account code/i);
      await user.type(codeInput, '1000'); // Existing code

      const submitButton = screen.getByRole('button', { name: /save/i });
      await user.click(submitButton);

      await waitFor(() => {
        expect(screen.getByText(/account code already exists/i)).toBeInTheDocument();
      });
    });

    it('should validate account name length', async () => {
      const user = userEvent.setup();
      
      render(
        <AccountForm
          onSubmit={mockOnSubmit}
          onCancel={mockOnCancel}
        />
      );

      const nameInput = screen.getByLabelText(/account name/i);
      await user.type(nameInput, 'a'.repeat(256)); // Too long

      const submitButton = screen.getByRole('button', { name: /save/i });
      await user.click(submitButton);

      await waitFor(() => {
        expect(screen.getByText(/account name too long/i)).toBeInTheDocument();
      });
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

      // Start with asset (debit)
      expect(screen.getByDisplayValue('debit')).toBeInTheDocument();

      // Change to liability
      const typeSelect = screen.getByTestId('select-trigger');
      await user.click(typeSelect);
      
      const liabilityOption = screen.getByTestId('select-item-liability');
      await user.click(liabilityOption);

      // Should now show credit
      await waitFor(() => {
        expect(screen.getByDisplayValue('credit')).toBeInTheDocument();
      });
    });

    it('should update available categories when account type changes', async () => {
      const user = userEvent.setup();
      
      render(
        <AccountForm
          onSubmit={mockOnSubmit}
          onCancel={mockOnCancel}
        />
      );

      // Change to expense type
      const typeSelect = screen.getByTestId('select-trigger');
      await user.click(typeSelect);
      
      const expenseOption = screen.getByTestId('select-item-expense');
      await user.click(expenseOption);

      // Should show expense categories
      await waitFor(() => {
        expect(screen.getByText(/operating expenses/i)).toBeInTheDocument();
        expect(screen.getByText(/administrative expenses/i)).toBeInTheDocument();
      });
    });

    it('should suggest account code prefix based on type', async () => {
      const user = userEvent.setup();
      
      render(
        <AccountForm
          onSubmit={mockOnSubmit}
          onCancel={mockOnCancel}
        />
      );

      // Change to liability type
      const typeSelect = screen.getByTestId('select-trigger');
      await user.click(typeSelect);
      
      const liabilityOption = screen.getByTestId('select-item-liability');
      await user.click(liabilityOption);

      const codeInput = screen.getByLabelText(/account code/i);
      
      // Should suggest starting with '2' for liability
      await waitFor(() => {
        expect(codeInput).toHaveValue('2');
      });
    });
  });

  describe('Parent Account Selection', () => {
    it('should show parent account options', () => {
      render(
        <AccountForm
          onSubmit={mockOnSubmit}
          onCancel={mockOnCancel}
          parentAccounts={mockParentAccounts}
        />
      );

      expect(screen.getByText('1000 - Assets')).toBeInTheDocument();
      expect(screen.getByText('2000 - Liabilities')).toBeInTheDocument();
    });

    it('should filter parent accounts by type', async () => {
      const user = userEvent.setup();
      
      render(
        <AccountForm
          onSubmit={mockOnSubmit}
          onCancel={mockOnCancel}
          parentAccounts={mockParentAccounts}
        />
      );

      // Change to liability type
      const typeSelect = screen.getByTestId('select-trigger');
      await user.click(typeSelect);
      
      const liabilityOption = screen.getByTestId('select-item-liability');
      await user.click(liabilityOption);

      // Should only show liability parent accounts
      await waitFor(() => {
        expect(screen.getByText('2000 - Liabilities')).toBeInTheDocument();
        expect(screen.queryByText('1000 - Assets')).not.toBeInTheDocument();
      });
    });

    it('should not allow circular parent relationships', async () => {
      const existingAccount = {
        id: '3',
        code: '1100',
        name: 'Current Assets',
        account_type: 'asset' as const,
        normal_balance: 'debit' as const,
        is_active: true,
        allows_posting: true,
        organization_id: 'org-1',
        created_at: '2023-01-01T00:00:00Z',
        updated_at: '2023-01-01T00:00:00Z'
      };

      const extendedParentAccounts = [
        ...mockParentAccounts,
        {
          id: '4',
          code: '1110',
          name: 'Child Asset',
          account_type: 'asset' as const,
          parent_id: '3', // Child of current account
          normal_balance: 'debit' as const,
          is_active: true,
          allows_posting: true,
          organization_id: 'org-1',
          created_at: '2023-01-01T00:00:00Z',
          updated_at: '2023-01-01T00:00:00Z'
        }
      ];

      render(
        <AccountForm
          account={existingAccount}
          onSubmit={mockOnSubmit}
          onCancel={mockOnCancel}
          parentAccounts={extendedParentAccounts}
        />
      );

      // Child account should not be available as parent
      expect(screen.queryByText('1110 - Child Asset')).not.toBeInTheDocument();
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

      // Fill out form
      await user.type(screen.getByLabelText(/account code/i), '1100');
      await user.type(screen.getByLabelText(/account name/i), 'Cash');
      await user.type(screen.getByLabelText(/georgian name/i), 'ნაღდი ფული');

      const submitButton = screen.getByRole('button', { name: /save/i });
      await user.click(submitButton);

      await waitFor(() => {
        expect(mockOnSubmit).toHaveBeenCalledWith({
          code: '1100',
          name: 'Cash',
          name_ka: 'ნაღდი ფული',
          account_type: 'asset',
          normal_balance: 'debit',
          is_active: true,
          allows_posting: true,
          requires_cost_center: false,
          requires_project: false,
          parent_id: '',
          description: '',
          description_ka: '',
          balance_sheet_category: '',
          tax_category: ''
        });
      });
    });

    it('should handle submission errors gracefully', async () => {
      const user = userEvent.setup();
      const mockSubmitError = jest.fn().mockRejectedValue(new Error('Server error'));
      
      render(
        <AccountForm
          onSubmit={mockSubmitError}
          onCancel={mockOnCancel}
        />
      );

      // Fill out form
      await user.type(screen.getByLabelText(/account code/i), '1100');
      await user.type(screen.getByLabelText(/account name/i), 'Cash');

      const submitButton = screen.getByRole('button', { name: /save/i });
      await user.click(submitButton);

      await waitFor(() => {
        expect(screen.getByText(/server error/i)).toBeInTheDocument();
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

      const cancelButton = screen.getByRole('button', { name: /cancel/i });
      await user.click(cancelButton);

      expect(mockOnCancel).toHaveBeenCalled();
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

      expect(screen.getByRole('textbox', { name: /account code/i })).toBeInTheDocument();
      expect(screen.getByRole('textbox', { name: /account name/i })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /save/i })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /cancel/i })).toBeInTheDocument();
    });

    it('should support keyboard navigation', async () => {
      const user = userEvent.setup();
      
      render(
        <AccountForm
          onSubmit={mockOnSubmit}
          onCancel={mockOnCancel}
        />
      );

      const codeInput = screen.getByLabelText(/account code/i);
      codeInput.focus();

      // Tab navigation should work
      await user.tab();
      expect(screen.getByLabelText(/account name/i)).toHaveFocus();

      await user.tab();
      expect(screen.getByLabelText(/georgian name/i)).toHaveFocus();
    });

    it('should announce validation errors to screen readers', async () => {
      const user = userEvent.setup();
      
      render(
        <AccountForm
          onSubmit={mockOnSubmit}
          onCancel={mockOnCancel}
        />
      );

      const submitButton = screen.getByRole('button', { name: /save/i });
      await user.click(submitButton);

      await waitFor(() => {
        const errorMessage = screen.getByText(/account code is required/i);
        expect(errorMessage).toHaveAttribute('aria-live', 'polite');
      });
    });
  });

  describe('Loading States', () => {
    it('should show loading indicator during submission', async () => {
      const user = userEvent.setup();
      const slowSubmit = jest.fn(() => new Promise(resolve => setTimeout(resolve, 1000)));
      
      render(
        <AccountForm
          onSubmit={slowSubmit}
          onCancel={mockOnCancel}
          isLoading={true}
        />
      );

      expect(screen.getByText(/saving/i)).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /save/i })).toBeDisabled();
    });

    it('should disable form inputs during loading', () => {
      render(
        <AccountForm
          onSubmit={mockOnSubmit}
          onCancel={mockOnCancel}
          isLoading={true}
        />
      );

      expect(screen.getByLabelText(/account code/i)).toBeDisabled();
      expect(screen.getByLabelText(/account name/i)).toBeDisabled();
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

      // Fill out form
      await user.type(screen.getByLabelText(/account code/i), '1100');
      await user.type(screen.getByLabelText(/account name/i), 'Cash');

      // Re-render component
      rerender(
        <AccountForm
          onSubmit={mockOnSubmit}
          onCancel={mockOnCancel}
        />
      );

      // Form data should be preserved
      expect(screen.getByDisplayValue('1100')).toBeInTheDocument();
      expect(screen.getByDisplayValue('Cash')).toBeInTheDocument();
    });

    it('should reset form when account prop changes', async () => {
      const user = userEvent.setup();
      const initialAccount = {
        id: '1',
        code: '1100',
        name: 'Cash',
        account_type: 'asset' as const,
        normal_balance: 'debit' as const,
        is_active: true,
        allows_posting: true,
        organization_id: 'org-1',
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

      // Change to different account
      const newAccount = {
        id: '2',
        code: '2100',
        name: 'Accounts Payable',
        account_type: 'liability' as const,
        normal_balance: 'credit' as const,
        is_active: true,
        allows_posting: true,
        organization_id: 'org-1',
        created_at: '2023-01-01T00:00:00Z',
        updated_at: '2023-01-01T00:00:00Z'
      };

      rerender(
        <AccountForm
          account={newAccount}
          onSubmit={mockOnSubmit}
          onCancel={mockOnCancel}
        />
      );

      await waitFor(() => {
        expect(screen.getByDisplayValue('2100')).toBeInTheDocument();
        expect(screen.getByDisplayValue('Accounts Payable')).toBeInTheDocument();
      });
    });
  });
});