/**
 * @constitution-meta
 * @version: 1.0.0
 * @context: accounting|backend
 * @principles: Data Reliability, Security & Access Control
 * @standards: Employee management, Salary calculations, Privacy protection
 * @last-updated: 2025-09-22
 */

import { supabaseClient } from '@/lib/supabase/client';
import { 
  Employee, 
  CreateEmployeeInput, 
  UpdateEmployeeInput,
  SalaryRecord,
  CreateSalaryRecordInput,
  validateEmployee,
  validateCreateEmployee,
  validateSalaryRecord,
  validateCreateSalaryRecord,
  isActiveEmployee,
  getFullName,
  calculateBasePay,
  calculateOvertimePay,
  getHourlyRate,
  EMPLOYEE_STATUS,
  EMPLOYMENT_TYPES
} from '@/lib/types/employee';

// Extended type for employee with salary information
export interface EmployeeWithSalaryInfo extends Employee {
  current_salary: number;
  salary_currency: string;
  last_salary_update: Date;
  total_earnings: number;
  has_active_salary: boolean;
}

export class EmployeeService {
  private supabase = supabaseClient;

  /**
   * Get employee by ID with RLS enforcement
   */
  async getEmployee(employeeId: string): Promise<{ data: Employee | null; error: string | null }> {
    try {
      const { data, error } = await this.supabase
        .from('employees')
        .select('*')
        .eq('id', employeeId)
        .single();

      if (error) {
        console.error('Error fetching employee:', error);
        return { data: null, error: error.message };
      }

      if (!data) {
        return { data: null, error: 'Employee not found' };
      }

      const validatedEmployee = validateEmployee(data);
      return { data: validatedEmployee, error: null };
    } catch (error) {
      console.error('Unexpected error in getEmployee:', error);
      return { data: null, error: 'Failed to fetch employee' };
    }
  }

  /**
   * Create new employee
   */
  async createEmployee(input: CreateEmployeeInput): Promise<{ data: Employee | null; error: string | null }> {
    try {
      const validatedInput = validateCreateEmployee(input);
      
      // Check for duplicate employee number within organization
      const { data: existingEmployee } = await this.supabase
        .from('employees')
        .select('id')
        .eq('organization_id', validatedInput.organization_id)
        .eq('employee_number', validatedInput.employee_number)
        .single();

      if (existingEmployee) {
        return { data: null, error: 'Employee number already exists in this organization' };
      }

      const { data, error } = await this.supabase
        .from('employees')
        .insert({
          ...validatedInput,
          created_at: new Date(),
          updated_at: new Date()
        })
        .select()
        .single();

      if (error) {
        console.error('Error creating employee:', error);
        return { data: null, error: error.message };
      }

      const validatedEmployee = validateEmployee(data);
      return { data: validatedEmployee, error: null };
    } catch (error) {
      console.error('Unexpected error in createEmployee:', error);
      return { data: null, error: 'Failed to create employee' };
    }
  }

  /**
   * Update employee
   */
  async updateEmployee(
    employeeId: string, 
    input: UpdateEmployeeInput
  ): Promise<{ data: Employee | null; error: string | null }> {
    try {
      // Get current employee for validation
      const { data: currentEmployee, error: currentError } = await this.getEmployee(employeeId);
      if (currentError || !currentEmployee) {
        return { data: null, error: 'Employee not found' };
      }

      // Check for duplicate employee number if changing
      if (input.employee_number && input.employee_number !== currentEmployee.employee_number) {
        const { data: existingEmployee } = await this.supabase
          .from('employees')
          .select('id')
          .eq('organization_id', currentEmployee.organization_id)
          .eq('employee_number', input.employee_number)
          .neq('id', employeeId)
          .single();

        if (existingEmployee) {
          return { data: null, error: 'Employee number already exists in this organization' };
        }
      }

      const { data, error } = await this.supabase
        .from('employees')
        .update({
          ...input,
          updated_at: new Date()
        })
        .eq('id', employeeId)
        .select()
        .single();

      if (error) {
        console.error('Error updating employee:', error);
        return { data: null, error: error.message };
      }

      const validatedEmployee = validateEmployee(data);
      return { data: validatedEmployee, error: null };
    } catch (error) {
      console.error('Unexpected error in updateEmployee:', error);
      return { data: null, error: 'Failed to update employee' };
    }
  }

  /**
   * Delete employee (soft delete by marking inactive)
   */
  async deleteEmployee(employeeId: string): Promise<{ success: boolean; error: string | null }> {
    try {
      // Check if employee has salary records
      const { data: salaryRecords, error: salaryError } = await this.supabase
        .from('salary_records')
        .select('id')
        .eq('employee_id', employeeId)
        .limit(1);

      if (salaryError) {
        return { success: false, error: salaryError.message };
      }

      if (salaryRecords && salaryRecords.length > 0) {
        // Soft delete - mark as inactive
        const { error } = await this.supabase
          .from('employees')
          .update({ 
            status: EMPLOYEE_STATUS.TERMINATED,
            termination_date: new Date(),
            updated_at: new Date()
          })
          .eq('id', employeeId);

        if (error) {
          console.error('Error soft deleting employee:', error);
          return { success: false, error: error.message };
        }

        return { success: true, error: null };
      } else {
        // Hard delete if no salary records
        const { error } = await this.supabase
          .from('employees')
          .delete()
          .eq('id', employeeId);

        if (error) {
          console.error('Error deleting employee:', error);
          return { success: false, error: error.message };
        }

        return { success: true, error: null };
      }
    } catch (error) {
      console.error('Unexpected error in deleteEmployee:', error);
      return { success: false, error: 'Failed to delete employee' };
    }
  }

  /**
   * Get employees for organization
   */
  async getEmployees(
    organizationId: string,
    filters?: {
      status?: keyof typeof EMPLOYEE_STATUS;
      employmentType?: keyof typeof EMPLOYMENT_TYPES;
      search?: string;
      limit?: number;
      offset?: number;
    }
  ): Promise<{ data: Employee[]; error: string | null; total?: number }> {
    try {
      let query = this.supabase
        .from('employees')
        .select('*', { count: 'exact' })
        .eq('organization_id', organizationId);

      // Apply filters
      if (filters?.status) {
        query = query.eq('status', filters.status);
      }

      if (filters?.employmentType) {
        query = query.eq('employment_type', filters.employmentType);
      }

      if (filters?.search) {
        query = query.or(`first_name.ilike.%${filters.search}%,last_name.ilike.%${filters.search}%,employee_number.ilike.%${filters.search}%`);
      }

      // Apply pagination
      if (filters?.limit) {
        query = query.limit(filters.limit);
      }

      if (filters?.offset) {
        query = query.range(filters.offset, (filters.offset + (filters.limit || 50)) - 1);
      }

      // Order by employee number
      query = query.order('employee_number');

      const { data, error, count } = await query;

      if (error) {
        console.error('Error fetching employees:', error);
        return { data: [], error: error.message };
      }

      const validatedEmployees = (data || []).map((employee: any) => validateEmployee(employee));
      return { data: validatedEmployees, error: null, total: count || 0 };
    } catch (error) {
      console.error('Unexpected error in getEmployees:', error);
      return { data: [], error: 'Failed to fetch employees' };
    }
  }

  /**
   * Get employee with salary information
   */
  async getEmployeeWithSalaryInfo(employeeId: string): Promise<{ data: EmployeeWithSalaryInfo | null; error: string | null }> {
    try {
      const { data: employee, error: employeeError } = await this.getEmployee(employeeId);
      if (employeeError || !employee) {
        return { data: null, error: 'Employee not found' };
      }

      // Get latest salary record
      const { data: latestSalary, error: salaryError } = await this.supabase
        .from('salary_records')
        .select('*')
        .eq('employee_id', employeeId)
        .order('pay_date', { ascending: false })
        .limit(1);

      if (salaryError) {
        console.error('Error fetching latest salary:', salaryError);
        return { data: null, error: salaryError.message };
      }

      const latestSalaryRecord = latestSalary?.[0] ? validateSalaryRecord(latestSalary[0]) : null;

      const employeeWithSalary: EmployeeWithSalaryInfo = {
        ...employee,
        current_salary: latestSalaryRecord?.base_pay || employee.base_salary,
        salary_currency: latestSalaryRecord?.currency || employee.currency,
        last_salary_update: latestSalaryRecord?.pay_date || employee.hire_date,
        total_earnings: latestSalaryRecord?.gross_pay || 0,
        has_active_salary: !!latestSalaryRecord
      };

      return { data: employeeWithSalary, error: null };
    } catch (error) {
      console.error('Unexpected error in getEmployeeWithSalaryInfo:', error);
      return { data: null, error: 'Failed to fetch employee with salary info' };
    }
  }

  /**
   * Create salary record for employee
   */
  async createSalaryRecord(input: CreateSalaryRecordInput): Promise<{ data: SalaryRecord | null; error: string | null }> {
    try {
      const validatedInput = validateCreateSalaryRecord(input);
      
      // Verify employee exists
      const { data: employee, error: employeeError } = await this.getEmployee(validatedInput.employee_id);
      if (employeeError || !employee) {
        return { data: null, error: 'Employee not found' };
      }

      // Check if there's already a salary record for this pay period
      const { data: existingSalary } = await this.supabase
        .from('salary_records')
        .select('id')
        .eq('employee_id', validatedInput.employee_id)
        .eq('pay_period_start', validatedInput.pay_period_start.toISOString())
        .eq('pay_period_end', validatedInput.pay_period_end.toISOString())
        .single();

      if (existingSalary) {
        return { data: null, error: 'Salary record already exists for this pay period' };
      }

      const { data, error } = await this.supabase
        .from('salary_records')
        .insert({
          ...validatedInput,
          created_at: new Date(),
          updated_at: new Date()
        })
        .select()
        .single();

      if (error) {
        console.error('Error creating salary record:', error);
        return { data: null, error: error.message };
      }

      const validatedSalaryRecord = validateSalaryRecord(data);
      return { data: validatedSalaryRecord, error: null };
    } catch (error) {
      console.error('Unexpected error in createSalaryRecord:', error);
      return { data: null, error: 'Failed to create salary record' };
    }
  }

  /**
   * Get salary history for employee
   */
  async getSalaryHistory(employeeId: string): Promise<{ data: SalaryRecord[]; error: string | null }> {
    try {
      const { data, error } = await this.supabase
        .from('salary_records')
        .select('*')
        .eq('employee_id', employeeId)
        .order('pay_date', { ascending: false });

      if (error) {
        console.error('Error fetching salary history:', error);
        return { data: [], error: error.message };
      }

      const validatedRecords = (data || []).map((record: any) => validateSalaryRecord(record));
      return { data: validatedRecords, error: null };
    } catch (error) {
      console.error('Unexpected error in getSalaryHistory:', error);
      return { data: [], error: 'Failed to fetch salary history' };
    }
  }

  /**
   * Calculate salary for employee for a given period
   */
  async calculateSalaryForPeriod(
    employeeId: string, 
    periodStart: Date, 
    periodEnd: Date
  ): Promise<{ 
    data: {
      basePay: number;
      overtimePay: number;
      grossPay: number;
      totalDeductions: number;
      netPay: number;
      regularHours: number;
      overtimeHours: number;
    } | null; 
    error: string | null 
  }> {
    try {
      const { data: employee, error: employeeError } = await this.getEmployee(employeeId);
      if (employeeError || !employee) {
        return { data: null, error: 'Employee not found' };
      }

      // For now, use basic calculation based on employee's base salary
      const payPeriodDays = Math.ceil((periodEnd.getTime() - periodStart.getTime()) / (1000 * 60 * 60 * 24));
      const regularHours = payPeriodDays * 8; // Assume 8 hours per day
      const overtimeHours = 0; // TODO: Get from timesheet data
      
      const basePay = calculateBasePay(employee, regularHours, payPeriodDays);
      const overtimePay = calculateOvertimePay(employee, overtimeHours);
      const grossPay = basePay + overtimePay;
      
      // Simple tax calculation (20% tax rate)
      const totalDeductions = grossPay * 0.20;
      const netPay = grossPay - totalDeductions;

      const calculation = {
        basePay,
        overtimePay,
        grossPay,
        totalDeductions,
        netPay,
        regularHours,
        overtimeHours
      };

      return { data: calculation, error: null };
    } catch (error) {
      console.error('Unexpected error in calculateSalaryForPeriod:', error);
      return { data: null, error: 'Failed to calculate salary for period' };
    }
  }

  /**
   * Get employee statistics for organization
   */
  async getEmployeeStats(organizationId: string): Promise<{ 
    data: {
      totalEmployees: number;
      activeEmployees: number;
      terminatedEmployees: number;
      averageSalary: number;
      totalPayroll: number;
      newHiresThisMonth: number;
    } | null; 
    error: string | null 
  }> {
    try {
      // Get all employees
      const { data: employees, error: employeesError } = await this.supabase
        .from('employees')
        .select('status, hire_date, base_salary')
        .eq('organization_id', organizationId);

      if (employeesError) {
        return { data: null, error: employeesError.message };
      }

      const totalEmployees = employees?.length || 0;
      const activeEmployees = employees?.filter((emp: any) => emp.status === EMPLOYEE_STATUS.ACTIVE).length || 0;
      const terminatedEmployees = employees?.filter((emp: any) => emp.status === EMPLOYEE_STATUS.TERMINATED).length || 0;

      // Get new hires this month
      const thisMonth = new Date();
      thisMonth.setDate(1);
      const newHiresThisMonth = employees?.filter((emp: any) => 
        new Date(emp.hire_date) >= thisMonth
      ).length || 0;

      // Calculate salary statistics
      const activeSalaries = employees?.filter((emp: any) => emp.status === EMPLOYEE_STATUS.ACTIVE)
        .map((emp: any) => emp.base_salary) || [];
      
      const totalPayroll = activeSalaries.reduce((sum: number, salary: number) => sum + salary, 0);
      const averageSalary = activeSalaries.length > 0 ? totalPayroll / activeSalaries.length : 0;

      const stats = {
        totalEmployees,
        activeEmployees,
        terminatedEmployees,
        averageSalary,
        totalPayroll,
        newHiresThisMonth
      };

      return { data: stats, error: null };
    } catch (error) {
      console.error('Unexpected error in getEmployeeStats:', error);
      return { data: null, error: 'Failed to get employee statistics' };
    }
  }

  /**
   * Utility methods for employee management
   */
  
  isActive(employee: Employee): boolean {
    return isActiveEmployee(employee);
  }

  getFullEmployeeName(employee: Employee): string {
    return getFullName(employee);
  }

  getEmployeeHourlyRate(employee: Employee): number {
    return getHourlyRate(employee);
  }

  calculateEmployeeBasePay(employee: Employee, regularHours: number, payPeriodDays: number): number {
    return calculateBasePay(employee, regularHours, payPeriodDays);
  }

  calculateEmployeeOvertimePay(employee: Employee, overtimeHours: number): number {
    return calculateOvertimePay(employee, overtimeHours);
  }

  formatCurrency(amount: number, currency: string = 'USD'): string {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: currency
    }).format(amount);
  }
}

// Singleton instance
export const employeeService = new EmployeeService();