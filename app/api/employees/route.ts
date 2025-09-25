/**
 * @constitution-meta
 * @version: 1.0.0
 * @context: backend
 * @principles: [Data Reliability, Security & Access Control]
 * @standards: [<200ms API response time, comprehensive error handling, type safety]
 * @last-updated: 2025-09-22
 */

import { NextRequest, NextResponse } from 'next/server';
import { employeeService } from '@/lib/services/employeeService';
import { Employee, CreateEmployeeInput } from '@/lib/types/employee';
import { z } from 'zod';

const getEmployeesSchema = z.object({
  organization_id: z.string().uuid('Invalid organization ID'),
  is_active: z.coerce.boolean().optional(),
});

export async function GET(request: NextRequest) {
  try {
    const url = new URL(request.url);
    const queryParams = {
      organization_id: url.searchParams.get('organization_id'),
      is_active: url.searchParams.get('is_active'),
    };

    // Remove null values
    const filteredParams = Object.fromEntries(
      Object.entries(queryParams).filter(([_, value]) => value !== null)
    );

    const validatedParams = getEmployeesSchema.parse(filteredParams);

    if (!validatedParams.organization_id) {
      return NextResponse.json(
        {
          error: {
            code: 'VALIDATION_ERROR',
            message: 'Organization ID is required',
            details: {}
          },
          timestamp: new Date().toISOString(),
          request_id: crypto.randomUUID(),
        },
        { status: 400 }
      );
    }

    // Get employees
    const { data: employees, error } = await employeeService.getEmployees(
      validatedParams.organization_id,
      validatedParams.is_active ? { 
        status: validatedParams.is_active ? 'ACTIVE' : 'INACTIVE' 
      } : undefined
    );

    if (error) {
      return NextResponse.json(
        {
          error: {
            code: 'INTERNAL_ERROR',
            message: error,
            details: {}
          },
          timestamp: new Date().toISOString(),
          request_id: crypto.randomUUID(),
        },
        { status: 500 }
      );
    }

    const response = {
      employees: employees.map((employee: Employee) => ({
        id: employee.id,
        employee_number: employee.employee_number,
        first_name: employee.first_name,
        last_name: employee.last_name,
        email: employee.email,
        position: employee.position,
        department: employee.department,
        base_salary: employee.base_salary,
        currency: employee.currency,
        status: employee.status,
        employment_type: employee.employment_type,
        hire_date: employee.hire_date,
      })),
    };

    return NextResponse.json(response, {
      status: 200,
      headers: {
        'Content-Type': 'application/json',
        'X-Request-ID': crypto.randomUUID(),
        'Cache-Control': 'public, max-age=3600',
      },
    });
  } catch (error) {
    console.error('Get employees error:', error);

    if (error instanceof z.ZodError) {
      return NextResponse.json(
        {
          error: {
            code: 'VALIDATION_ERROR',
            message: 'Invalid request parameters',
            details: error.issues.map(issue => ({ 
              field: issue.path.join('.'), 
              message: issue.message 
            })),
          },
          timestamp: new Date().toISOString(),
          request_id: crypto.randomUUID(),
        },
        { status: 400 }
      );
    }

    return NextResponse.json(
      {
        error: {
          code: 'INTERNAL_ERROR',
          message: 'An unexpected error occurred',
          details: {},
        },
        timestamp: new Date().toISOString(),
        request_id: crypto.randomUUID(),
      },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();

    // Create employee
    const { data: employee, error } = await employeeService.createEmployee(body as CreateEmployeeInput);

    if (error) {
      return NextResponse.json(
        {
          error: {
            code: 'INTERNAL_ERROR',
            message: error,
            details: {}
          },
          timestamp: new Date().toISOString(),
          request_id: crypto.randomUUID(),
        },
        { status: 500 }
      );
    }

    if (!employee) {
      return NextResponse.json(
        {
          error: {
            code: 'CREATION_FAILED',
            message: 'Failed to create employee',
            details: {}
          },
          timestamp: new Date().toISOString(),
          request_id: crypto.randomUUID(),
        },
        { status: 500 }
      );
    }

    const response = {
      employee: {
        id: employee.id,
        employee_number: employee.employee_number,
        first_name: employee.first_name,
        last_name: employee.last_name,
        email: employee.email,
        position: employee.position,
        department: employee.department,
        base_salary: employee.base_salary,
        currency: employee.currency,
        status: employee.status,
        employment_type: employee.employment_type,
        hire_date: employee.hire_date,
      },
    };

    return NextResponse.json(response, {
      status: 201,
      headers: {
        'Content-Type': 'application/json',
        'X-Request-ID': crypto.randomUUID(),
      },
    });
  } catch (error) {
    console.error('Create employee error:', error);

    return NextResponse.json(
      {
        error: {
          code: 'INTERNAL_ERROR',
          message: 'An unexpected error occurred',
          details: {},
        },
        timestamp: new Date().toISOString(),
        request_id: crypto.randomUUID(),
      },
      { status: 500 }
    );
  }
}