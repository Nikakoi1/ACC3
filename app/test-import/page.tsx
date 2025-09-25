/**
 * @constitution-meta
 * @version: 1.0.0
 * @context: frontend
 * @principles: ["clarity-over-complexity"]
 * @standards: ["wcag-aa-accessibility"]
 * @last-updated: 2025-09-21
 */

'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Alert, AlertDescription } from '@/components/ui/alert';
import AccountImport from '@/components/import/account-import';
import { importAccountsAction } from '@/lib/actions/import-accounts';
import type { AccountImportRow, ImportAccountRow } from '@/lib/types/import';
import { AlertCircle, FileSpreadsheet, Download } from 'lucide-react';

// Test page to demo chart of accounts import without authentication
export default function TestImportPage() {
  const [importedAccounts, setImportedAccounts] = useState<ImportAccountRow[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  // Dummy organization ID for testing
  const TEST_ORG_ID = '639468d8-3ad1-4d0f-b2f4-29feddabfeed'; // Using existing Adviso org

  const handleAccountImport = async (accounts: any[]) => {
    try {
      setError(null);
      setSuccess(null);
      
      console.log('Importing accounts:', accounts);
      
      // For demo purposes, just show the accounts
      setImportedAccounts(accounts);
      setSuccess(`Successfully processed ${accounts.length} accounts for import!`);
      
      // Uncomment this to actually import to database:
      /*
      const result = await importAccountsAction(accounts, TEST_ORG_ID);
      if (result.success) {
        setSuccess(`Successfully imported ${result.imported} accounts!`);
        setImportedAccounts([]);
      } else {
        setError(result.error || 'Failed to import accounts');
      }
      */
      
    } catch (error) {
      console.error('Import error:', error);
      setError('An unexpected error occurred during import');
    }
  };

  const downloadSampleCsv = () => {
    const sampleData = `code,name,name_ka,account_type,parent_code,currency
1000,Cash,ნაღდი ფული,asset,,GEL
1100,Bank Account,საბანკო ანგარიში,asset,,GEL
2000,Accounts Payable,ვალდებულებები,liability,,GEL
3000,Equity,კაპიტალი,equity,,GEL
4000,Revenue,შემოსავალი,revenue,,GEL
5000,Expenses,ხარჯები,expense,,GEL`;
    
    const blob = new Blob([sampleData], { type: 'text/csv' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'sample-chart-of-accounts.csv';
    a.click();
    window.URL.revokeObjectURL(url);
  };

  return (
    <div className="min-h-screen bg-gray-50 py-8">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Header */}
        <div className="text-center mb-8">
          <h1 className="text-3xl font-bold text-gray-900 mb-4">
            Chart of Accounts Import - Test Page
          </h1>
          <p className="text-lg text-gray-600">
            Test the Excel/CSV chart of accounts import functionality
          </p>
        </div>

        {/* Download Sample */}
        <div className="bg-white rounded-lg shadow p-6 mb-6">
          <h2 className="text-xl font-semibold mb-4 flex items-center">
            <Download className="h-5 w-5 mr-2" />
            Sample File
          </h2>
          <p className="text-gray-600 mb-4">
            Download a sample CSV file to test the import functionality:
          </p>
          <Button onClick={downloadSampleCsv} variant="outline">
            <Download className="h-4 w-4 mr-2" />
            Download sample-chart-of-accounts.csv
          </Button>
        </div>

        {/* Import Component */}
        <div className="bg-white rounded-lg shadow p-6 mb-6">
          <h2 className="text-xl font-semibold mb-4 flex items-center">
            <FileSpreadsheet className="h-5 w-5 mr-2" />
            Import Chart of Accounts
          </h2>
          <AccountImport onImportComplete={handleAccountImport} />
        </div>

        {/* Results */}
        {error && (
          <Alert variant="destructive" className="mb-6">
            <AlertCircle className="h-4 w-4" />
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}

        {success && (
          <Alert variant="default" className="mb-6 border-green-500 bg-green-50">
            <AlertCircle className="h-4 w-4 text-green-600" />
            <AlertDescription className="text-green-800">{success}</AlertDescription>
          </Alert>
        )}

        {/* Imported Accounts Preview */}
        {importedAccounts.length > 0 && (
          <div className="bg-white rounded-lg shadow p-6">
            <h2 className="text-xl font-semibold mb-4">
              Processed Accounts ({importedAccounts.length})
            </h2>
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-gray-200">
                <thead className="bg-gray-50">
                  <tr>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Code
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Name
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Name (Georgian)
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Type
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Currency
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Parent
                    </th>
                  </tr>
                </thead>
                <tbody className="bg-white divide-y divide-gray-200">
                  {importedAccounts.map((account, index) => (
                    <tr key={index}>
                      <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900">
                        {account.code}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                        {account.name}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                        {account.name_ka || '-'}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${
                          account.account_type === 'asset' ? 'bg-blue-100 text-blue-800' :
                          account.account_type === 'liability' ? 'bg-red-100 text-red-800' :
                          account.account_type === 'equity' ? 'bg-purple-100 text-purple-800' :
                          account.account_type === 'revenue' ? 'bg-green-100 text-green-800' :
                          account.account_type === 'expense' ? 'bg-orange-100 text-orange-800' :
                          'bg-gray-100 text-gray-800'
                        }`}>
                          {account.account_type}
                        </span>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <span className="inline-flex px-2 py-1 text-xs font-semibold rounded-full bg-green-100 text-green-800">
                          GEL
                        </span>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                        {account.parent_code || '-'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            
            <div className="mt-6 text-center">
              <Button
                onClick={() => {
                  setImportedAccounts([]);
                  setSuccess(null);
                }}
                variant="outline"
              >
                Clear Results
              </Button>
            </div>
          </div>
        )}

        {/* Instructions */}
        <div className="bg-blue-50 border border-blue-200 rounded-lg p-6 mt-6">
          <h3 className="text-lg font-semibold text-blue-900 mb-2">
            How to Test
          </h3>
          <ol className="list-decimal list-inside text-blue-800 space-y-2">
            <li>Download the sample CSV file above</li>
            <li>Upload it using the import component</li>
            <li>Review the parsed accounts in the preview table</li>
            <li>The accounts are processed but not saved to database (for testing)</li>
            <li>To enable actual database import, uncomment the import code in the handler</li>
          </ol>
        </div>
      </div>
    </div>
  );
}