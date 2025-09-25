/**
 * @constitution-meta
 * @version: 1.0.0
 * @context: frontend
 * @principles: [clarity-over-complexity, data-reliability]
 * @standards: [accessibility, comprehensive-validation]
 * @last-updated: 2025-09-22
 */

'use client';

import React, { useState, useCallback, useRef } from 'react';
import { Upload, FileText, X, CheckCircle, AlertCircle, Download, Eye } from 'lucide-react';
import Papa from 'papaparse';
import * as XLSX from 'xlsx';

import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { 
  Dialog, 
  DialogContent, 
  DialogDescription, 
  DialogHeader, 
  DialogTitle 
} from '@/components/ui/dialog';
import { 
  Table, 
  TableBody, 
  TableCell, 
  TableHead, 
  TableHeader, 
  TableRow 
} from '@/components/ui/table';
import { Label } from '@/components/ui/label';
import { Checkbox } from '@/components/ui/checkbox';

import { 
  SUPPORTED_FILE_TYPES,
  ImportValidationResult,
  ImportPreviewData,
  importAccountRowSchema,
  validateAccountHierarchy,
  findDuplicateAccounts,
  FILE_PROCESSING_LIMITS,
  SAMPLE_IMPORT_DATA,
  EXPECTED_COLUMNS,
  REQUIRED_COLUMNS,
  normalizeColumnHeader,
  FileImportResult,
  ImportValidationError,
  type AccountImportRow,
  type ImportAccountRow,
} from '@/lib/types/import';
import { ACCOUNT_TYPES, NORMAL_BALANCES, type AccountType } from '@/lib/types/account';

// =====================================
// TYPES
// =====================================

interface AccountImportProps {
  onImportComplete: (accounts: ImportAccountRow[]) => void;
  onCancel?: () => void;
  maxFileSize?: number; // in MB
}

interface FilePreviewProps {
  data: ImportAccountRow[];
  validation: ImportValidationResult;
  onConfirm: () => void;
  onCancel: () => void;
  fileName: string;
}

// =====================================
// FILE PREVIEW COMPONENT
// =====================================

function FilePreview({ data, validation, onConfirm, onCancel, fileName }: FilePreviewProps) {
  const [showAllRows, setShowAllRows] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitMsg, setSubmitMsg] = useState<string | null>(null);
  const displayRows = showAllRows ? data : data.slice(0, 10);

  return (
    <div className="space-y-6">
      {/* File Info */}
      <div className="flex items-center justify-between">
        <div className="flex items-center space-x-2">
          <FileText className="h-5 w-5 text-blue-600" />
          <span className="font-medium">{fileName}</span>
          <span className="text-sm text-gray-500">({data.length} rows)</span>
        </div>
        <Button variant="outline" size="sm" onClick={onCancel}>
          <X className="h-4 w-4 mr-2" />
          Cancel
        </Button>
      </div>

      {/* Validation Results */}
      {!validation.valid && (
        <Alert variant="destructive">
          <AlertCircle className="h-4 w-4" />
          <AlertDescription>
            <div className="space-y-2">
              <p className="font-medium">Import validation failed:</p>
              <ul className="list-disc list-inside space-y-1">
                {validation.errors.slice(0, 5).map((error, index) => (
                  <li key={index} className="text-sm">
                    Row {error.row}: {error.message}
                  </li>
                ))}
                {validation.errors.length > 5 && (
                  <li className="text-sm">
                    ... and {validation.errors.length - 5} more errors
                  </li>
                )}
              </ul>
            </div>
          </AlertDescription>
        </Alert>
      )}

      {/* Warnings */}
      {validation.warnings.length > 0 && (
        <Alert>
          <AlertCircle className="h-4 w-4" />
          <AlertDescription>
            <div className="space-y-2">
              <p className="font-medium">Warnings ({validation.warnings.length}):</p>
              <ul className="list-disc list-inside space-y-1">
                {validation.warnings.slice(0, 3).map((warning, index) => (
                  <li key={index} className="text-sm">
                    {warning}
                  </li>
                ))}
                {validation.warnings.length > 3 && (
                  <li className="text-sm">
                    ... and {validation.warnings.length - 3} more warnings
                  </li>
                )}
              </ul>
            </div>
          </AlertDescription>
        </Alert>
      )}

      {/* Success Summary */}
      {validation.valid && (
        <Alert className="border-green-200 bg-green-50">
          <CheckCircle className="h-4 w-4 text-green-600" />
          <AlertDescription className="text-green-800">
            Ready to import {validation.validRows} accounts
          </AlertDescription>
        </Alert>
      )}

      {/* Data Preview Table */}
      <div className="border rounded-lg overflow-hidden">
        <div className="bg-gray-50 px-4 py-2 border-b flex items-center justify-between">
          <h4 className="font-medium text-sm">Data Preview</h4>
          {data.length > 10 && (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setShowAllRows(!showAllRows)}
            >
              <Eye className="h-4 w-4 mr-2" />
              {showAllRows ? 'Show Less' : `Show All (${data.length})`}
            </Button>
          )}
        </div>
        
        <div className="overflow-x-auto max-h-96">
          <table className="w-full text-sm">
            <thead className="bg-gray-50 border-b sticky top-0">
              <tr>
                <th className="px-3 py-2 text-left font-medium text-gray-900">Code</th>
                <th className="px-3 py-2 text-left font-medium text-gray-900">Name</th>
                <th className="px-3 py-2 text-left font-medium text-gray-900">Type</th>
                <th className="px-3 py-2 text-left font-medium text-gray-900">Parent</th>
                <th className="px-3 py-2 text-left font-medium text-gray-900">Active</th>
              </tr>
            </thead>
            <tbody>
              {displayRows.map((row, index) => {
                const hasError = validation.errors.some(e => e.row === index + 1);
                return (
                  <tr 
                    key={index} 
                    className={`border-b ${hasError ? 'bg-red-50' : 'hover:bg-gray-50'}`}
                  >
                    <td className="px-3 py-2 font-mono text-xs">{row.code}</td>
                    <td className="px-3 py-2">{row.name}</td>
                    <td className="px-3 py-2">
                      <span className={`inline-flex px-2 py-1 rounded-full text-xs font-medium ${
                        isValidAccountType(row.account_type) 
                          ? 'bg-green-100 text-green-800' 
                          : 'bg-red-100 text-red-800'
                      }`}>
                        {row.account_type}
                      </span>
                    </td>
                    <td className="px-3 py-2 font-mono text-xs">{row.parent_code || '-'}</td>
                    <td className="px-3 py-2">
                      <span className={`inline-flex px-2 py-1 rounded-full text-xs font-medium ${
                        row.is_active
                          ? 'bg-green-100 text-green-800'
                          : 'bg-gray-100 text-gray-800'
                      }`}>
                        {row.is_active ? 'Active' : 'Inactive'}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Action Buttons */}
      <div className="flex justify-between items-center space-x-3">
        <div className="text-xs text-gray-500">
          {submitting && 'Importing accounts… This may take a moment.'}
          {submitMsg && <span className="text-gray-600"> {submitMsg}</span>}
        </div>
        <Button variant="outline" onClick={onCancel}>
          Cancel
        </Button>
        <Button 
          onClick={async () => {
            try {
              setSubmitMsg(null);
              setSubmitting(true);
              await onConfirm();
              setSubmitMsg('Import completed.');
            } catch (e) {
              setSubmitMsg('Import failed.');
            } finally {
              setSubmitting(false);
            }
          }} 
          disabled={!validation.valid || submitting}
          className="flex items-center"
        >
          <CheckCircle className="h-4 w-4 mr-2" />
          {submitting ? 'Importing…' : `Import ${validation.validRows} Accounts`}
        </Button>
      </div>
    </div>
  );
}

// =====================================
// MAIN COMPONENT
// =====================================

export default function AccountImport({ 
  onImportComplete, 
  onCancel, 
  maxFileSize = 5 
}: AccountImportProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isDragOver, setIsDragOver] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [fileResult, setFileResult] = useState<FileImportResult | null>(null);
  const [validation, setValidation] = useState<ImportValidationResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [parsedRows, setParsedRows] = useState<ImportAccountRow[]>([]);

  // =====================================
  // FILE PROCESSING
  // =====================================

  const processFile = useCallback(async (file: File): Promise<FileImportResult> => {
    const isExcel = file.name.endsWith('.xlsx') || file.name.endsWith('.xls');
    const isCsv = file.name.endsWith('.csv');

    if (!isExcel && !isCsv) {
      throw new Error('Please upload a CSV or Excel file (.csv, .xlsx, .xls)');
    }

    if (file.size > maxFileSize * 1024 * 1024) {
      throw new Error(`File size must be less than ${maxFileSize}MB`);
    }

    return new Promise((resolve, reject) => {
      if (isExcel) {
        // Process Excel file
        const reader = new FileReader();
        reader.onload = (e) => {
          try {
            const data = e.target?.result;
            const workbook = XLSX.read(data, { type: 'binary' });
            const sheetName = workbook.SheetNames[0];
            if (!sheetName) {
              reject(new Error('No worksheets found in Excel file'));
              return;
            }
            const worksheet = workbook.Sheets[sheetName];
            if (!worksheet) {
              reject(new Error('Could not read worksheet from Excel file'));
              return;
            }
            const jsonData = XLSX.utils.sheet_to_json(worksheet, { header: 1 });

            if (jsonData.length < 2) {
              reject(new Error('File must contain at least a header row and one data row'));
              return;
            }

            const headers = (jsonData[0] as string[]).map(h => normalizeColumnHeader(h || ''));
            const rows = jsonData.slice(1) as any[][];

            const processedData = rows
              .filter(row => row.some(cell => cell !== null && cell !== undefined && cell !== ''))
              .map((row) => {
                const rowData: any = {};
                headers.forEach((header, index) => {
                  if (header && row[index] !== null && row[index] !== undefined) {
                    rowData[header] = String(row[index]).trim();
                  }
                });
                return rowData;
              });

            resolve({
              success: true,
              data: processedData,
              fileName: file.name,
              rowCount: processedData.length,
            });
          } catch (error) {
            reject(new Error(`Failed to parse Excel file: ${error instanceof Error ? error.message : 'Unknown error'}`));
          }
        };
        reader.onerror = () => reject(new Error('Failed to read file'));
        reader.readAsBinaryString(file);
      } else {
        // Process CSV file
        Papa.parse(file, {
          header: true,
          skipEmptyLines: true,
          transformHeader: (header) => normalizeColumnHeader(header),
          complete: (results) => {
            if (results.errors.length > 0) {
              reject(new Error(`CSV parsing errors: ${results.errors.map(e => e.message).join(', ')}`));
              return;
            }

            if (!results.data || results.data.length === 0) {
              reject(new Error('File appears to be empty or contains no valid data'));
              return;
            }

            // Sanitize rows to drop undefined optional properties for exactOptionalPropertyTypes
            const sanitized = (results.data as any[]).map(sanitizeRawRow);
            resolve({
              success: true,
              data: sanitized,
              fileName: file.name,
              rowCount: sanitized.length,
            });
          },
          error: (error) => {
            reject(new Error(`Failed to parse CSV: ${error.message}`));
          },
        });
      }
    });
  }, [maxFileSize]);

  // =====================================
  // DATA VALIDATION
  // =====================================

  const validateImportData = useCallback((data: AccountImportRow[]): ImportValidationResult => {
    const errors: ImportValidationError[] = [];
    const warnings: string[] = [];
    let validRowsCount = 0;

    // Check for required columns
    const firstRow = data[0];
    if (!firstRow) {
      return {
        valid: false,
        totalRows: 0,
        validRows: 0,
        errors: [{ row: 0, field: 'file', message: 'No data found in file' }],
        hierarchyErrors: [],
        duplicateErrors: [],
        warnings: [],
      };
    }

  const availableColumns = Object.keys(firstRow);
    const missingRequired = REQUIRED_COLUMNS.filter(col => !availableColumns.includes(col));
    
    if (missingRequired.length > 0) {
      errors.push({
        row: 0,
        field: 'columns',
        message: `Missing required columns: ${missingRequired.join(', ')}`,
      });
    }

    // Validate each row
    data.forEach((row, index) => {
      const rowNumber = index + 1;

      try {
        // Basic schema validation
        const validated = importAccountRowSchema.parse(row) as ImportAccountRow;

        // Validate account type again for preview robustness
        if (!isValidAccountType(validated.account_type)) {
          errors.push({
            row: rowNumber,
            field: 'account_type',
            message: `Invalid account type: ${validated.account_type}`,
            value: validated.account_type,
          });
        }

        // Warn if normal balance is not provided (we'll default during processing)
        if (!row.normal_balance) {
          const def = getDefaultNormalBalance(validated.account_type);
          warnings.push(`Row ${rowNumber}: Normal balance not specified, will default to '${def}'`);
        }

        validRowsCount += 1;
        
      } catch (validationError) {
        const message = validationError instanceof Error ? validationError.message : 'Invalid row';
        errors.push({
          row: rowNumber,
          field: 'row',
          message,
        });
      }
    });

    // Cross-row validations
  const hierarchyErrors = validateAccountHierarchy(data as unknown as ImportAccountRow[]);
  const duplicateErrors = findDuplicateAccounts(data as unknown as ImportAccountRow[]);

    return {
      valid: errors.length === 0 && hierarchyErrors.length === 0 && duplicateErrors.length === 0,
      totalRows: data.length,
      validRows: validRowsCount,
      errors,
      hierarchyErrors,
      duplicateErrors,
      warnings,
    };
  }, []);

  // =====================================
  // FILE HANDLING
  // =====================================

  const handleFileSelect = useCallback(async (file: File) => {
    setIsProcessing(true);
    setError(null);
    setFileResult(null);
    setValidation(null);

    try {
      const result = await processFile(file);
      setFileResult(result);

      if (result.success && result.data) {
        const validationResult = validateImportData(result.data);
        setValidation(validationResult);
        // Derive parsed rows (valid ones)
        const goodRows: ImportAccountRow[] = [];
        for (const row of result.data) {
          const parsed = importAccountRowSchema.safeParse(row);
          if (parsed.success) {
            goodRows.push(parsed.data);
          }
        }
        setParsedRows(goodRows);
      }
    } catch (error) {
      setError(error instanceof Error ? error.message : 'Failed to process file');
    } finally {
      setIsProcessing(false);
    }
  }, [processFile, validateImportData]);

  const handleFileInput = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      handleFileSelect(file);
    }
  }, [handleFileSelect]);

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragOver(false);
    
    const file = e.dataTransfer.files[0];
    if (file) {
      handleFileSelect(file);
    }
  }, [handleFileSelect]);

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragOver(true);
  }, []);

  const handleDragLeave = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragOver(false);
  }, []);

  // =====================================
  // ACTIONS
  // =====================================

  const downloadSample = useCallback(() => {
    const blob = new Blob([SAMPLE_IMPORT_DATA], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'sample-chart-of-accounts.csv';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }, []);

  const handleConfirmImport = useCallback(async () => {
    if (parsedRows.length > 0 && validation?.valid) {
      await Promise.resolve(onImportComplete(parsedRows));
    }
  }, [parsedRows, validation, onImportComplete]);

  const resetImport = useCallback(() => {
    setFileResult(null);
    setValidation(null);
    setError(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  }, []);

  // =====================================
  // RENDER
  // =====================================

  if (fileResult && validation) {
    return (
      <FilePreview
        data={parsedRows}
        validation={validation}
        onConfirm={handleConfirmImport}
        onCancel={resetImport}
        fileName={fileResult.fileName}
      />
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="text-center">
        <h3 className="text-lg font-medium text-gray-900">
          Import Chart of Accounts
        </h3>
        <p className="mt-2 text-sm text-gray-600">
          Upload an Excel (.xlsx) or CSV file with your chart of accounts
        </p>
      </div>

      {/* Error Alert */}
      {error && (
        <Alert variant="destructive">
          <AlertCircle className="h-4 w-4" />
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      {/* File Upload Area */}
      <div
        className={`relative border-2 border-dashed rounded-lg p-8 text-center transition-colors ${
          isDragOver 
            ? 'border-blue-400 bg-blue-50' 
            : 'border-gray-300 hover:border-gray-400'
        } ${isProcessing ? 'opacity-50 pointer-events-none' : ''}`}
        onDrop={handleDrop}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
      >
        <input
          ref={fileInputRef}
          type="file"
          accept=".csv,.xlsx,.xls"
          onChange={handleFileInput}
          className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
          disabled={isProcessing}
        />
        
        <div className="space-y-4">
          <Upload className="mx-auto h-12 w-12 text-gray-400" />
          
          {isProcessing ? (
            <div className="space-y-2">
              <p className="text-sm font-medium text-gray-900">Processing file...</p>
              <div className="w-full bg-gray-200 rounded-full h-2">
                <div className="bg-blue-600 h-2 rounded-full animate-pulse w-3/4"></div>
              </div>
            </div>
          ) : (
            <div className="space-y-2">
              <p className="text-sm font-medium text-gray-900">
                Drop your file here, or click to browse
              </p>
              <p className="text-xs text-gray-500">
                Supports CSV, Excel files (max {maxFileSize}MB)
              </p>
            </div>
          )}
        </div>
      </div>

      {/* Actions */}
      <div className="flex items-center justify-between">
        <Button
          variant="outline"
          onClick={downloadSample}
          className="flex items-center"
        >
          <Download className="h-4 w-4 mr-2" />
          Download Sample Template
        </Button>
        
        {onCancel && (
          <Button variant="ghost" onClick={onCancel}>
            Cancel
          </Button>
        )}
      </div>

      {/* Format Instructions */}
      <div className="bg-gray-50 rounded-lg p-4">
        <h4 className="font-medium text-sm text-gray-900 mb-2">
          Required File Format
        </h4>
        <div className="text-sm text-gray-600 space-y-1">
          <p><strong>Required columns:</strong> code, name, account_type</p>
          <p><strong>Optional columns:</strong> name_ka, description, parent_code, normal_balance, currency, etc.</p>
          <p><strong>Account types:</strong> asset, liability, equity, revenue, expense</p>
          <p><strong>Currencies:</strong> GEL, USD, EUR, GBP, CHF, RUB, TRY (defaults to organization currency)</p>
          <p><strong>Normal balance:</strong> debit or credit (auto-detected if not provided)</p>
        </div>
      </div>
    </div>
  );
}

// =====================================
// LOCAL HELPERS
// =====================================

function isValidAccountType(value: string): value is AccountType {
  const allowed = new Set<string>([
    ACCOUNT_TYPES.ASSET,
    ACCOUNT_TYPES.LIABILITY,
    ACCOUNT_TYPES.EQUITY,
    ACCOUNT_TYPES.REVENUE,
    ACCOUNT_TYPES.EXPENSE,
  ]);
  return allowed.has(value);
}

function getDefaultNormalBalance(accountType: AccountType): 'debit' | 'credit' {
  return NORMAL_BALANCES[accountType];
}

function sanitizeRawRow(row: any): AccountImportRow {
  // Build an object only with defined values (no undefined properties)
  const out: Record<string, any> = {};
  Object.keys(row || {}).forEach((key) => {
    const val = row[key];
    if (val !== undefined) {
      out[key] = val;
    }
  });
  return out as AccountImportRow;
}