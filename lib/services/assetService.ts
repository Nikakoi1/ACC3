/**
 * @constitution-meta
 * @version: 1.0.0
 * @context: accounting|backend
 * @principles: Data Reliability, Security & Access Control
 * @standards: Asset tracking, Depreciation calculations, Audit trails
 * @last-updated: 2025-09-22
 */

import { supabaseClient } from '@/lib/supabase/client';
import { 
  Asset, 
  CreateAssetInput, 
  UpdateAssetInput,
  ASSET_STATUS,
  DEPRECIATION_METHODS,
  assetSchema
} from '@/lib/types/asset';

// Extended type for asset with depreciation information
export interface AssetWithDepreciation extends Asset {
  depreciation_records: any[];
  total_depreciation: number;
  current_book_value: number;
  accumulated_depreciation: number;
  remaining_life_years: number;
  last_depreciation_date?: Date;
}

// Asset depreciation record interface
interface AssetDepreciation {
  id: string;
  asset_id: string;
  organization_id: string;
  year: number;
  month: number;
  period_start_date: Date;
  period_end_date: Date;
  beginning_book_value: number;
  depreciation_expense: number;
  accumulated_depreciation: number;
  ending_book_value: number;
  is_calculated: boolean;
  is_posted: boolean;
  journal_entry_id?: string;
  units_produced?: number;
  created_at: Date;
  updated_at: Date;
}

interface CreateAssetDepreciationInput {
  asset_id: string;
  organization_id: string;
  year: number;
  month: number;
  period_start_date: Date;
  period_end_date: Date;
  beginning_book_value: number;
  depreciation_expense: number;
  accumulated_depreciation: number;
  ending_book_value: number;
  units_produced?: number;
}

export class AssetService {
  private supabase = supabaseClient;
  private assetCache = new Map<string, Asset[]>();
  private cacheExpiry = new Map<string, number>();
  private readonly CACHE_DURATION = 15 * 60 * 1000; // 15 minutes

  /**
   * Create new asset
   */
  async createAsset(
    assetData: CreateAssetInput
  ): Promise<{ data: Asset | null; error: string | null }> {
    try {
      const validatedData = assetSchema.parse({
        ...assetData,
        id: crypto.randomUUID(),
        created_at: new Date(),
        updated_at: new Date()
      });

      const { data, error } = await this.supabase
        .from('assets')
        .insert(validatedData)
        .select()
        .single() as { data: Asset | null; error: any };

      if (error) {
        return { data: null, error: `Failed to create asset: ${error.message}` };
      }

      // Clear cache for organization
      if (data) {
        this.clearCacheForOrganization(data.organization_id);
      }

      return { data, error: null };
    } catch (error) {
      console.error('Unexpected error in createAsset:', error);
      return { data: null, error: 'Failed to create asset' };
    }
  }

  /**
   * Get assets for organization
   */
  async getAssets(
    organizationId: string,
    filters: {
      category?: string;
      status?: string;
      location?: string;
      limit?: number;
      offset?: number;
    } = {}
  ): Promise<{ data: Asset[]; error: string | null }> {
    try {
      const cacheKey = `assets-${organizationId}-${JSON.stringify(filters)}`;
      
      // Check cache first
      if (this.isValidCache(cacheKey)) {
        return { data: this.assetCache.get(cacheKey) || [], error: null };
      }

      let query = this.supabase
        .from('assets')
        .select('*')
        .eq('organization_id', organizationId)
        .order('created_at', { ascending: false });

      if (filters.category) {
        query = query.eq('category', filters.category);
      }

      if (filters.status) {
        query = query.eq('status', filters.status);
      }

      if (filters.location) {
        query = query.eq('location', filters.location);
      }

      if (filters.limit) {
        query = query.limit(filters.limit);
      }

      if (filters.offset) {
        query = query.range(filters.offset, filters.offset + (filters.limit || 50) - 1);
      }

      const { data, error } = await query as { data: Asset[] | null; error: any };

      if (error) {
        return { data: [], error: `Failed to fetch assets: ${error.message}` };
      }

      // Cache the results
      if (data) {
        this.setCache(cacheKey, data);
      }

      return { data: data || [], error: null };
    } catch (error) {
      console.error('Unexpected error in getAssets:', error);
      return { data: [], error: 'Failed to fetch assets' };
    }
  }

  /**
   * Get asset by ID
   */
  async getAssetById(assetId: string): Promise<{ data: Asset | null; error: string | null }> {
    try {
      const { data, error } = await this.supabase
        .from('assets')
        .select('*')
        .eq('id', assetId)
        .single() as { data: Asset | null; error: any };

      if (error) {
        return { data: null, error: `Failed to fetch asset: ${error.message}` };
      }

      return { data, error: null };
    } catch (error) {
      console.error('Unexpected error in getAssetById:', error);
      return { data: null, error: 'Failed to fetch asset' };
    }
  }

  /**
   * Update asset
   */
  async updateAsset(
    assetId: string,
    updateData: UpdateAssetInput
  ): Promise<{ data: Asset | null; error: string | null }> {
    try {
      const { data, error } = await this.supabase
        .from('assets')
        .update({
          ...updateData,
          updated_at: new Date()
        })
        .eq('id', assetId)
        .select()
        .single() as { data: Asset | null; error: any };

      if (error) {
        return { data: null, error: `Failed to update asset: ${error.message}` };
      }

      // Clear cache for organization
      if (data) {
        this.clearCacheForOrganization(data.organization_id);
      }

      return { data, error: null };
    } catch (error) {
      console.error('Unexpected error in updateAsset:', error);
      return { data: null, error: 'Failed to update asset' };
    }
  }

  /**
   * Delete asset
   */
  async deleteAsset(assetId: string): Promise<{ error: string | null }> {
    try {
      // Get asset first to clear cache
      const { data: asset } = await this.getAssetById(assetId);

      const { error } = await this.supabase
        .from('assets')
        .delete()
        .eq('id', assetId);

      if (error) {
        return { error: `Failed to delete asset: ${error.message}` };
      }

      // Clear cache for organization
      if (asset) {
        this.clearCacheForOrganization(asset.organization_id);
      }

      return { error: null };
    } catch (error) {
      console.error('Unexpected error in deleteAsset:', error);
      return { error: 'Failed to delete asset' };
    }
  }

  /**
   * Get asset with depreciation information
   */
  async getAssetWithDepreciation(assetId: string): Promise<{ data: AssetWithDepreciation | null; error: string | null }> {
    try {
      // Get asset details
      const { data: asset, error: assetError } = await this.getAssetById(assetId);

      if (assetError || !asset) {
        return { data: null, error: assetError || 'Asset not found' };
      }

      // Get depreciation records
      const { data: depreciationRecords, error: depreciationError } = await this.supabase
        .from('depreciation_schedules')
        .select('*')
        .eq('asset_id', assetId)
        .order('year', { ascending: true })
        .order('month', { ascending: true }) as { data: any[] | null; error: any };

      if (depreciationError) {
        return { data: null, error: `Failed to fetch depreciation records: ${depreciationError.message}` };
      }

      // Calculate totals
      const totalDepreciation = (depreciationRecords || []).reduce((sum: number, record: any) => 
        sum + (record.depreciation_expense || 0), 0
      );

      const currentBookValue = asset.original_cost - asset.accumulated_depreciation;
      const remainingLifeYears = Math.max(0, asset.useful_life_years - 
        (new Date().getFullYear() - new Date(asset.placed_in_service_date).getFullYear()));

      const lastDepreciationRecord = depreciationRecords && depreciationRecords.length > 0 
        ? depreciationRecords[depreciationRecords.length - 1] 
        : null;

      const assetWithDepreciation: AssetWithDepreciation = {
        ...asset,
        depreciation_records: depreciationRecords || [],
        total_depreciation: totalDepreciation,
        current_book_value: currentBookValue,
        accumulated_depreciation: asset.accumulated_depreciation,
        remaining_life_years: remainingLifeYears,
        last_depreciation_date: lastDepreciationRecord?.period_end_date || undefined
      };

      return { data: assetWithDepreciation, error: null };
    } catch (error) {
      console.error('Unexpected error in getAssetWithDepreciation:', error);
      return { data: null, error: 'Failed to fetch asset with depreciation' };
    }
  }

  /**
   * Create depreciation record
   */
  async createDepreciationRecord(input: CreateAssetDepreciationInput): Promise<{ data: AssetDepreciation | null; error: string | null }> {
    try {
      const { data, error } = await this.supabase
        .from('depreciation_schedules')
        .insert({
          ...input,
          id: crypto.randomUUID(),
          is_calculated: true,
          is_posted: false,
          created_at: new Date(),
          updated_at: new Date()
        })
        .select()
        .single() as { data: AssetDepreciation | null; error: any };

      if (error) {
        return { data: null, error: `Failed to create depreciation record: ${error.message}` };
      }

      return { data, error: null };
    } catch (error) {
      console.error('Unexpected error in createDepreciationRecord:', error);
      return { data: null, error: 'Failed to create depreciation record' };
    }
  }

  /**
   * Calculate monthly depreciation for an asset
   */
  async calculateMonthlyDepreciation(asset: AssetWithDepreciation): Promise<{ amount: number; error: string | null }> {
    try {
      if (asset.status !== ASSET_STATUS.ACTIVE) {
        return { amount: 0, error: null };
      }

      const depreciableAmount = asset.original_cost - asset.salvage_value;
      const totalMonths = asset.useful_life_years * 12;
      
      // Simplified straight-line calculation
      const monthlyDepreciation = depreciableAmount / totalMonths;

      // Get current accumulated depreciation
      const currentAccumulated = asset.accumulated_depreciation;
      const maxDepreciation = depreciableAmount;

      // Check if asset is fully depreciated
      if (currentAccumulated >= maxDepreciation) {
        return { amount: 0, error: null };
      }

      // Ensure we don't exceed the depreciable amount
      const remainingToDepreciate = maxDepreciation - currentAccumulated;
      const finalAmount = Math.min(monthlyDepreciation, remainingToDepreciate);

      return { amount: Math.round(finalAmount * 100) / 100, error: null };
    } catch (error) {
      console.error('Error calculating monthly depreciation:', error);
      return { amount: 0, error: 'Failed to calculate depreciation' };
    }
  }

  /**
   * Generate depreciation schedule for asset
   */
  async generateDepreciationSchedule(assetId: string, startYear: number): Promise<{ data: AssetDepreciation[]; error: string | null }> {
    try {
      const { data: asset, error: assetError } = await this.getAssetWithDepreciation(assetId);

      if (assetError || !asset) {
        return { data: [], error: assetError || 'Asset not found' };
      }

      const schedule: AssetDepreciation[] = [];
      const depreciableAmount = asset.original_cost - asset.salvage_value;
      const monthlyDepreciation = depreciableAmount / (asset.useful_life_years * 12);
      
      let accumulatedDepreciation = asset.accumulated_depreciation;
      let bookValue = asset.original_cost - accumulatedDepreciation;

      for (let year = startYear; year < startYear + asset.useful_life_years; year++) {
        for (let month = 1; month <= 12; month++) {
          if (accumulatedDepreciation >= depreciableAmount) {
            break;
          }

          const depreciationAmount = Math.min(monthlyDepreciation, depreciableAmount - accumulatedDepreciation);
          accumulatedDepreciation += depreciationAmount;
          bookValue -= depreciationAmount;

          const date = new Date(year, month - 1, 1);
          const endDate = new Date(year, month, 0);

          schedule.push({
            id: crypto.randomUUID(),
            asset_id: assetId,
            organization_id: asset.organization_id,
            year,
            month,
            period_start_date: date,
            period_end_date: endDate,
            beginning_book_value: bookValue + depreciationAmount,
            depreciation_expense: depreciationAmount,
            accumulated_depreciation: accumulatedDepreciation,
            ending_book_value: bookValue,
            is_calculated: true,
            is_posted: false,
            created_at: new Date(),
            updated_at: new Date()
          });
        }
      }

      return { data: schedule, error: null };
    } catch (error) {
      console.error('Error generating depreciation schedule:', error);
      return { data: [], error: 'Failed to generate depreciation schedule' };
    }
  }

  /**
   * Check if asset is active
   */
  isAssetActive(asset: Asset): boolean {
    return asset.status === ASSET_STATUS.ACTIVE;
  }

  /**
   * Get current value of asset
   */
  getCurrentValue(originalCost: number, accumulatedDepreciation: number): number {
    return Math.max(0, originalCost - accumulatedDepreciation);
  }

  /**
   * Get accumulated depreciation from records
   */
  getAccumulatedDepreciation(depreciationRecords: AssetDepreciation[]): number {
    return depreciationRecords.reduce((sum, record) => sum + record.depreciation_expense, 0);
  }

  /**
   * Calculate monthly depreciation using specified method
   */
  calculateMonthlyDepreciationAmount(
    originalCost: number, 
    salvageValue: number, 
    usefulLifeYears: number, 
    method: string = 'straight_line'
  ): number {
    const depreciableAmount = originalCost - salvageValue;
    const totalMonths = usefulLifeYears * 12;

    switch (method) {
      case 'straight_line':
        return depreciableAmount / totalMonths;
      
      case 'declining_balance':
        // Simplified declining balance (would need more complex calculation)
        return (depreciableAmount * 0.2) / 12; // 20% declining rate
      
      default:
        return depreciableAmount / totalMonths;
    }
  }

  // Private helper methods

  private isValidCache(key: string): boolean {
    const expiry = this.cacheExpiry.get(key);
    return expiry ? expiry > Date.now() : false;
  }

  private setCache(key: string, data: Asset[]): void {
    this.assetCache.set(key, data);
    this.cacheExpiry.set(key, Date.now() + this.CACHE_DURATION);
  }

  private clearCacheForOrganization(organizationId: string): void {
    const keysToDelete: string[] = [];
    for (const [key] of this.assetCache) {
      if (key.includes(organizationId)) {
        keysToDelete.push(key);
      }
    }
    
    keysToDelete.forEach(key => {
      this.assetCache.delete(key);
      this.cacheExpiry.delete(key);
    });
  }

  /**
   * Clear all cached assets
   */
  clearCache(): void {
    this.assetCache.clear();
    this.cacheExpiry.clear();
  }

  /**
   * Get asset statistics for organization
   */
  async getAssetStats(organizationId: string): Promise<{
    total_assets: number;
    total_value: number;
    assets_by_category: Record<string, number>;
    assets_by_status: Record<string, number>;
    average_age_years: number;
  }> {
    try {
      const { data: assets, error } = await this.getAssets(organizationId);

      if (error || !assets) {
        return {
          total_assets: 0,
          total_value: 0,
          assets_by_category: {},
          assets_by_status: {},
          average_age_years: 0
        };
      }

      const totalAssets = assets.length;
      const totalValue = assets.reduce((sum, asset) => sum + asset.original_cost, 0);

      const assetsByCategory = assets.reduce((acc: Record<string, number>, asset) => {
        acc[asset.category] = (acc[asset.category] || 0) + 1;
        return acc;
      }, {});

      const assetsByStatus = assets.reduce((acc: Record<string, number>, asset) => {
        acc[asset.status] = (acc[asset.status] || 0) + 1;
        return acc;
      }, {});

      // Calculate average age
      const currentDate = new Date();
      const totalAgeYears = assets.reduce((sum, asset) => {
        const ageMs = currentDate.getTime() - new Date(asset.acquisition_date).getTime();
        const ageYears = ageMs / (1000 * 60 * 60 * 24 * 365.25);
        return sum + ageYears;
      }, 0);

      const averageAgeYears = totalAssets > 0 ? totalAgeYears / totalAssets : 0;

      return {
        total_assets: totalAssets,
        total_value: totalValue,
        assets_by_category: assetsByCategory,
        assets_by_status: assetsByStatus,
        average_age_years: Math.round(averageAgeYears * 100) / 100
      };
    } catch (error) {
      console.error('Error getting asset stats:', error);
      return {
        total_assets: 0,
        total_value: 0,
        assets_by_category: {},
        assets_by_status: {},
        average_age_years: 0
      };
    }
  }
}

// Singleton instance
export const assetService = new AssetService();