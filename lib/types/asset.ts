/**
 * @constitution-meta
 * @version: 1.0.0
 * @context: accounting|frontend|backend
 * @principles: Data Reliability, Double-Entry Integrity
 * @standards: Asset depreciation calculation, Financial reporting compliance
 * @last-updated: 2025-09-22
 */

import { z } from 'zod';

// Asset categories
export const ASSET_CATEGORIES = {
  PROPERTY_PLANT_EQUIPMENT: 'property_plant_equipment',
  INTANGIBLE: 'intangible',
  INVESTMENT: 'investment',
  CURRENT: 'current',
  OTHER: 'other'
} as const;

// Asset status
export const ASSET_STATUS = {
  ACTIVE: 'active',
  INACTIVE: 'inactive',
  DISPOSED: 'disposed',
  UNDER_CONSTRUCTION: 'under_construction',
  FULLY_DEPRECIATED: 'fully_depreciated'
} as const;

// Depreciation methods
export const DEPRECIATION_METHODS = {
  STRAIGHT_LINE: 'straight_line',
  DECLINING_BALANCE: 'declining_balance',
  DOUBLE_DECLINING_BALANCE: 'double_declining_balance',
  UNITS_OF_PRODUCTION: 'units_of_production',
  SUM_OF_YEARS_DIGITS: 'sum_of_years_digits'
} as const;

// Asset schema
export const assetSchema = z.object({
  id: z.string().uuid('Invalid asset ID format'),
  organization_id: z.string().uuid('Invalid organization ID'),
  asset_number: z.string()
    .min(1, 'Asset number is required')
    .max(50, 'Asset number too long'),
  name: z.string()
    .min(1, 'Asset name is required')
    .max(255, 'Asset name too long'),
  description: z.string()
    .max(1000, 'Asset description too long')
    .optional(),
  category: z.enum([
    ASSET_CATEGORIES.PROPERTY_PLANT_EQUIPMENT,
    ASSET_CATEGORIES.INTANGIBLE,
    ASSET_CATEGORIES.INVESTMENT,
    ASSET_CATEGORIES.CURRENT,
    ASSET_CATEGORIES.OTHER
  ]),
  status: z.enum([
    ASSET_STATUS.ACTIVE,
    ASSET_STATUS.INACTIVE,
    ASSET_STATUS.DISPOSED,
    ASSET_STATUS.UNDER_CONSTRUCTION,
    ASSET_STATUS.FULLY_DEPRECIATED
  ]).default(ASSET_STATUS.ACTIVE),
  
  // Asset account linking
  asset_account_id: z.string().uuid('Invalid asset account ID'),
  accumulated_depreciation_account_id: z.string().uuid('Invalid accumulated depreciation account ID'),
  depreciation_expense_account_id: z.string().uuid('Invalid depreciation expense account ID'),
  
  // Financial information
  original_cost: z.number()
    .min(0, 'Original cost cannot be negative')
    .multipleOf(0.01, 'Original cost must have maximum 2 decimal places'),
  salvage_value: z.number()
    .min(0, 'Salvage value cannot be negative')
    .multipleOf(0.01, 'Salvage value must have maximum 2 decimal places')
    .default(0),
  current_book_value: z.number()
    .min(0, 'Current book value cannot be negative')
    .multipleOf(0.01, 'Current book value must have maximum 2 decimal places'),
  accumulated_depreciation: z.number()
    .min(0, 'Accumulated depreciation cannot be negative')
    .multipleOf(0.01, 'Accumulated depreciation must have maximum 2 decimal places')
    .default(0),
  
  // Depreciation configuration
  depreciation_method: z.enum([
    DEPRECIATION_METHODS.STRAIGHT_LINE,
    DEPRECIATION_METHODS.DECLINING_BALANCE,
    DEPRECIATION_METHODS.DOUBLE_DECLINING_BALANCE,
    DEPRECIATION_METHODS.UNITS_OF_PRODUCTION,
    DEPRECIATION_METHODS.SUM_OF_YEARS_DIGITS
  ]),
  useful_life_years: z.number()
    .int('Useful life must be an integer')
    .min(1, 'Useful life must be at least 1 year')
    .max(100, 'Useful life cannot exceed 100 years'),
  useful_life_units: z.number()
    .int('Useful life units must be an integer')
    .min(1, 'Useful life units must be positive')
    .optional(),
  depreciation_rate: z.number()
    .min(0, 'Depreciation rate cannot be negative')
    .max(1, 'Depreciation rate cannot exceed 100%')
    .optional(),
  
  // Dates
  acquisition_date: z.date('Invalid acquisition date'),
  placed_in_service_date: z.date('Invalid placed in service date'),
  disposal_date: z.date().optional(),
  last_depreciation_date: z.date().optional(),
  
  // Physical information
  serial_number: z.string().max(100, 'Serial number too long').optional(),
  model: z.string().max(100, 'Model too long').optional(),
  manufacturer: z.string().max(100, 'Manufacturer too long').optional(),
  location: z.string().max(255, 'Location too long').optional(),
  condition: z.enum(['excellent', 'good', 'fair', 'poor']).optional(),
  
  // Maintenance and warranty
  warranty_expiry_date: z.date().optional(),
  last_maintenance_date: z.date().optional(),
  next_maintenance_date: z.date().optional(),
  maintenance_notes: z.string().max(1000, 'Maintenance notes too long').optional(),
  
  // Currency
  currency: z.string()
    .length(3, 'Currency code must be 3 characters')
    .regex(/^[A-Z]{3}$/, 'Currency code must be uppercase letters'),
  
  // System fields
  created_at: z.date().default(() => new Date()),
  updated_at: z.date().default(() => new Date()),
  created_by: z.string().uuid('Invalid creator user ID')
}).refine(
  (data) => data.salvage_value <= data.original_cost,
  {
    message: 'Salvage value cannot exceed original cost',
    path: ['salvage_value']
  }
).refine(
  (data) => data.placed_in_service_date >= data.acquisition_date,
  {
    message: 'Placed in service date must be on or after acquisition date',
    path: ['placed_in_service_date']
  }
).refine(
  (data) => {
    if (data.disposal_date) {
      return data.disposal_date >= data.placed_in_service_date;
    }
    return true;
  },
  {
    message: 'Disposal date must be on or after placed in service date',
    path: ['disposal_date']
  }
);

// Depreciation schedule schema
export const depreciationScheduleSchema = z.object({
  id: z.string().uuid('Invalid depreciation schedule ID format'),
  asset_id: z.string().uuid('Invalid asset ID'),
  organization_id: z.string().uuid('Invalid organization ID'),
  
  // Schedule period
  year: z.number().int().min(1900).max(2100),
  month: z.number().int().min(1).max(12),
  period_start_date: z.date(),
  period_end_date: z.date(),
  
  // Depreciation amounts
  beginning_book_value: z.number()
    .min(0, 'Beginning book value cannot be negative')
    .multipleOf(0.01, 'Beginning book value must have maximum 2 decimal places'),
  depreciation_expense: z.number()
    .min(0, 'Depreciation expense cannot be negative')
    .multipleOf(0.01, 'Depreciation expense must have maximum 2 decimal places'),
  accumulated_depreciation: z.number()
    .min(0, 'Accumulated depreciation cannot be negative')
    .multipleOf(0.01, 'Accumulated depreciation must have maximum 2 decimal places'),
  ending_book_value: z.number()
    .min(0, 'Ending book value cannot be negative')
    .multipleOf(0.01, 'Ending book value must have maximum 2 decimal places'),
  
  // Status and processing
  is_calculated: z.boolean().default(false),
  is_posted: z.boolean().default(false),
  journal_entry_id: z.string().uuid().optional(),
  
  // Units of production specific
  units_produced: z.number()
    .min(0, 'Units produced cannot be negative')
    .optional(),
  
  // System fields
  created_at: z.date().default(() => new Date()),
  updated_at: z.date().default(() => new Date()),
  calculated_at: z.date().optional(),
  posted_at: z.date().optional()
}).refine(
  (data) => data.period_end_date >= data.period_start_date,
  {
    message: 'Period end date must be on or after start date',
    path: ['period_end_date']
  }
).refine(
  (data) => {
    // Ending book value should equal beginning book value minus depreciation expense
    const calculatedEndingValue = data.beginning_book_value - data.depreciation_expense;
    return Math.abs(data.ending_book_value - calculatedEndingValue) < 0.01;
  },
  {
    message: 'Ending book value must equal beginning book value minus depreciation expense',
    path: ['ending_book_value']
  }
);

// Create schemas
export const createAssetSchema = assetSchema.omit({
  id: true,
  current_book_value: true,
  accumulated_depreciation: true,
  last_depreciation_date: true,
  created_at: true,
  updated_at: true
}).extend({
  // Current book value should equal original cost initially
}).transform((data) => ({
  ...data,
  current_book_value: data.original_cost,
  accumulated_depreciation: 0
}));

export const updateAssetSchema = assetSchema.partial().omit({
  id: true,
  organization_id: true,
  created_at: true,
  created_by: true
}).extend({
  updated_at: z.date().default(() => new Date())
});

export const createDepreciationScheduleSchema = depreciationScheduleSchema.omit({
  id: true,
  is_calculated: true,
  is_posted: true,
  journal_entry_id: true,
  created_at: true,
  updated_at: true,
  calculated_at: true,
  posted_at: true
});

// Type definitions
export type Asset = z.infer<typeof assetSchema>;
export type DepreciationSchedule = z.infer<typeof depreciationScheduleSchema>;
export type CreateAssetInput = z.infer<typeof createAssetSchema>;
export type UpdateAssetInput = z.infer<typeof updateAssetSchema>;
export type CreateDepreciationScheduleInput = z.infer<typeof createDepreciationScheduleSchema>;

// Asset types
export type AssetCategory = typeof ASSET_CATEGORIES[keyof typeof ASSET_CATEGORIES];
export type AssetStatus = typeof ASSET_STATUS[keyof typeof ASSET_STATUS];
export type DepreciationMethod = typeof DEPRECIATION_METHODS[keyof typeof DEPRECIATION_METHODS];

// Helper functions
export const isActiveAsset = (asset: Asset): boolean => {
  return asset.status === ASSET_STATUS.ACTIVE;
};

export const isDisposedAsset = (asset: Asset): boolean => {
  return asset.status === ASSET_STATUS.DISPOSED;
};

export const isFullyDepreciated = (asset: Asset): boolean => {
  return asset.status === ASSET_STATUS.FULLY_DEPRECIATED || 
         asset.current_book_value <= asset.salvage_value;
};

export const getDepreciableAmount = (asset: Asset): number => {
  return asset.original_cost - asset.salvage_value;
};

export const getUsefulLifeRemaining = (asset: Asset): number => {
  if (!asset.placed_in_service_date) return asset.useful_life_years;
  
  const currentDate = new Date();
  const serviceYears = (currentDate.getTime() - asset.placed_in_service_date.getTime()) / 
                      (1000 * 60 * 60 * 24 * 365.25);
  return Math.max(0, asset.useful_life_years - serviceYears);
};

export const calculateStraightLineDepreciation = (asset: Asset): number => {
  const depreciableAmount = getDepreciableAmount(asset);
  return depreciableAmount / asset.useful_life_years;
};

export const calculateDecliningBalanceDepreciation = (
  asset: Asset, 
  currentBookValue: number,
  rate?: number
): number => {
  const depreciationRate = rate || (1 / asset.useful_life_years);
  const calculatedDepreciation = currentBookValue * depreciationRate;
  
  // Ensure we don't depreciate below salvage value
  const maxDepreciation = Math.max(0, currentBookValue - asset.salvage_value);
  return Math.min(calculatedDepreciation, maxDepreciation);
};

export const calculateDoubleDecliningBalanceDepreciation = (
  asset: Asset,
  currentBookValue: number
): number => {
  const rate = 2 / asset.useful_life_years;
  return calculateDecliningBalanceDepreciation(asset, currentBookValue, rate);
};

export const calculateUnitsOfProductionDepreciation = (
  asset: Asset,
  unitsProduced: number
): number => {
  if (!asset.useful_life_units) return 0;
  
  const depreciableAmount = getDepreciableAmount(asset);
  const ratePerUnit = depreciableAmount / asset.useful_life_units;
  return unitsProduced * ratePerUnit;
};

export const calculateSumOfYearsDigitsDepreciation = (
  asset: Asset,
  yearNumber: number
): number => {
  const depreciableAmount = getDepreciableAmount(asset);
  const sumOfYears = (asset.useful_life_years * (asset.useful_life_years + 1)) / 2;
  const yearsRemaining = asset.useful_life_years - yearNumber + 1;
  return (yearsRemaining / sumOfYears) * depreciableAmount;
};

export const calculateMonthlyDepreciation = (
  asset: Asset,
  year: number,
  month: number,
  unitsProduced?: number
): number => {
  switch (asset.depreciation_method) {
    case DEPRECIATION_METHODS.STRAIGHT_LINE:
      return calculateStraightLineDepreciation(asset) / 12;
    
    case DEPRECIATION_METHODS.DECLINING_BALANCE:
      return calculateDecliningBalanceDepreciation(asset, asset.current_book_value) / 12;
    
    case DEPRECIATION_METHODS.DOUBLE_DECLINING_BALANCE:
      return calculateDoubleDecliningBalanceDepreciation(asset, asset.current_book_value) / 12;
    
    case DEPRECIATION_METHODS.UNITS_OF_PRODUCTION:
      return calculateUnitsOfProductionDepreciation(asset, unitsProduced || 0);
    
    case DEPRECIATION_METHODS.SUM_OF_YEARS_DIGITS:
      const serviceDate = asset.placed_in_service_date;
      const serviceYear = year - serviceDate.getFullYear() + 1;
      return calculateSumOfYearsDigitsDepreciation(asset, serviceYear) / 12;
    
    default:
      return 0;
  }
};

export const generateAssetNumber = (organizationId: string, category: AssetCategory): string => {
  const categoryCode = category.substring(0, 3).toUpperCase();
  const timestamp = Date.now().toString().slice(-6);
  return `${categoryCode}-${timestamp}`;
};

export const updateAssetBookValue = (asset: Asset, depreciationAmount: number): Asset => {
  const newAccumulatedDepreciation = asset.accumulated_depreciation + depreciationAmount;
  const newBookValue = asset.original_cost - newAccumulatedDepreciation;
  
  return {
    ...asset,
    accumulated_depreciation: newAccumulatedDepreciation,
    current_book_value: Math.max(newBookValue, asset.salvage_value),
    last_depreciation_date: new Date(),
    status: newBookValue <= asset.salvage_value ? ASSET_STATUS.FULLY_DEPRECIATED : asset.status
  };
};

// Validation helpers
export const validateAsset = (data: unknown): Asset => {
  return assetSchema.parse(data);
};

export const validateCreateAsset = (data: unknown): CreateAssetInput => {
  return createAssetSchema.parse(data);
};

export const validateDepreciationSchedule = (data: unknown): DepreciationSchedule => {
  return depreciationScheduleSchema.parse(data);
};

// Default configurations
export const DEFAULT_ASSET_CONFIG: Partial<CreateAssetInput> = {
  category: ASSET_CATEGORIES.PROPERTY_PLANT_EQUIPMENT,
  status: ASSET_STATUS.ACTIVE,
  salvage_value: 0,
  depreciation_method: DEPRECIATION_METHODS.STRAIGHT_LINE,
  useful_life_years: 5,
  currency: 'USD'
};

export const DEPRECIATION_METHOD_DESCRIPTIONS = {
  [DEPRECIATION_METHODS.STRAIGHT_LINE]: 'Equal depreciation each year over useful life',
  [DEPRECIATION_METHODS.DECLINING_BALANCE]: 'Higher depreciation in early years, declining over time',
  [DEPRECIATION_METHODS.DOUBLE_DECLINING_BALANCE]: 'Accelerated depreciation at twice the straight-line rate',
  [DEPRECIATION_METHODS.UNITS_OF_PRODUCTION]: 'Depreciation based on actual usage/production',
  [DEPRECIATION_METHODS.SUM_OF_YEARS_DIGITS]: 'Accelerated method using sum of years formula'
} as const;