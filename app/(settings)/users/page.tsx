/**
 * @constitution-meta
 * @version: 1.0.0
 * @context: frontend
 * @principles: [Security & Access Control, Clarity Over Complexity]
 * @standards: [WCAG AA accessibility, <500ms response time, component documentation]
 * @last-updated: 2024-09-22
 */

'use client';

import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { userService } from '@/lib/services/userService';
import { USER_ROLES, USER_PERMISSIONS, UserProfile } from '@/lib/types/user';
import { 
  Users, 
  UserPlus, 
  Shield, 
  Mail, 
  Edit3, 
  Trash2,
  Check,
  X,
  Search,
  Filter,
  Download,
  RefreshCw,
  Crown,
  Briefcase,
  User as UserIcon,
  AlertCircle
} from 'lucide-react';

/**
 * User Management page component
 * Manages organization users, roles, and permissions
 */
export default function UserManagementPage() {
  const [searchTerm, setSearchTerm] = useState('');
  const [roleFilter, setRoleFilter] = useState<string>('all');
  const [isInviting, setIsInviting] = useState(false);
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRole, setInviteRole] = useState<string>(USER_ROLES.USER);
  const [editingUser, setEditingUser] = useState<string | null>(null);
  const [editForm, setEditForm] = useState<Partial<UserProfile>>({});

  const queryClient = useQueryClient();

  // Fetch organization users
  const { data: usersResponse, isLoading, error } = useQuery({
    queryKey: ['organization-users', 'org-id', roleFilter],
    queryFn: async () => {
      return await userService.getUsersByOrganization('org-id', roleFilter === 'all' ? undefined : roleFilter);
    },
  });

  const users = usersResponse?.data || [];

  // Update user role mutation
  const updateRoleMutation = useMutation({
    mutationFn: async ({ userId, newRole }: { userId: string; newRole: string }) => {
      return await userService.updateUserRole(userId, 'org-id', newRole);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['organization-users'] });
      setEditingUser(null);
      setEditForm({});
    },
  });

  // Remove user mutation
  const removeUserMutation = useMutation({
    mutationFn: async (userId: string) => {
      return await userService.removeUserFromOrganization(userId, 'org-id');
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['organization-users'] });
    },
  });

  // Add user to organization mutation
  const addUserMutation = useMutation({
    mutationFn: async ({ userId, role }: { userId: string; role: string }) => {
      return await userService.addUserToOrganization(userId, 'org-id', role);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['organization-users'] });
      setIsInviting(false);
      setInviteEmail('');
      setInviteRole(USER_ROLES.USER);
    },
  });

  const filteredUsers = users.filter(user => {
    const matchesSearch = user.email.toLowerCase().includes(searchTerm.toLowerCase()) ||
                         (user.full_name?.toLowerCase().includes(searchTerm.toLowerCase()) ?? false);
    const matchesRole = roleFilter === 'all' || user.role === roleFilter;
    return matchesSearch && matchesRole;
  });

  const getRoleIcon = (role: string) => {
    switch (role) {
      case USER_ROLES.ADMIN:
        return <Crown className="w-4 h-4 text-yellow-500" />;
      case USER_ROLES.ACCOUNTANT:
        return <Briefcase className="w-4 h-4 text-blue-500" />;
      case USER_ROLES.USER:
        return <UserIcon className="w-4 h-4 text-gray-500" />;
      default:
        return null;
    }
  };

  const getRoleColor = (role: string) => {
    switch (role) {
      case USER_ROLES.ADMIN:
        return 'bg-yellow-100 text-yellow-800';
      case USER_ROLES.ACCOUNTANT:
        return 'bg-blue-100 text-blue-800';
      case USER_ROLES.USER:
        return 'bg-gray-100 text-gray-800';
      default:
        return 'bg-gray-100 text-gray-800';
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'active':
        return 'bg-green-100 text-green-800';
      case 'inactive':
        return 'bg-gray-100 text-gray-800';
      case 'pending':
        return 'bg-yellow-100 text-yellow-800';
      default:
        return 'bg-gray-100 text-gray-800';
    }
  };

  const handleEditUser = (user: UserProfile) => {
    setEditingUser(user.id);
    setEditForm(user);
  };

  const handleSaveUser = () => {
    if (editingUser && editForm.role) {
      updateRoleMutation.mutate({ userId: editingUser, newRole: editForm.role });
    }
  };

  const handleRemoveUser = (userId: string) => {
    if (confirm('Are you sure you want to remove this user from the organization?')) {
      removeUserMutation.mutate(userId);
    }
  };

  const handleInviteUser = () => {
    // For demo purposes, we'll create a mock user ID
    // In real implementation, this would send an invitation email
    const mockUserId = 'invite-' + Date.now();
    addUserMutation.mutate({ userId: mockUserId, role: inviteRole });
  };

  const handleExport = () => {
    const exportData = users.map(user => ({
      Email: user.email,
      'Full Name': user.full_name || '',
      Role: user.role,
      Language: user.language_preference,
      Currency: user.functional_currency,
      'Joined Date': user.created_at?.toISOString().split('T')[0] || '',
      Status: 'active' // Default status since it's not in the user profile
    }));

    const csvContent = [
      Object.keys(exportData[0] || {}).join(','),
      ...exportData.map(row => Object.values(row).map(val => `"${val}"`).join(','))
    ].join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'organization-users.csv';
    link.click();
    URL.revokeObjectURL(url);
  };

  const getPermissionSummary = (role: string) => {
    const permissions = USER_PERMISSIONS[role as keyof typeof USER_PERMISSIONS] || [];
    return permissions.length > 3 
      ? `${permissions.slice(0, 3).join(', ')} and ${permissions.length - 3} more`
      : permissions.join(', ');
  };

  if (error) {
    return (
      <div className="p-6">
        <div className="bg-red-50 border border-red-200 rounded-lg p-4">
          <h3 className="text-red-800 font-medium">Error Loading Users</h3>
          <p className="text-red-700 text-sm mt-1">
            Failed to load organization users. Please try again.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="p-6 space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">User Management</h1>
          <p className="text-gray-600 mt-1">
            Manage organization users, roles, and permissions
          </p>
        </div>
        <div className="flex space-x-3">
          <Button
            variant="outline"
            onClick={() => queryClient.invalidateQueries({ queryKey: ['organization-users'] })}
            disabled={isLoading}
          >
            <RefreshCw className={`w-4 h-4 mr-2 ${isLoading ? 'animate-spin' : ''}`} />
            Refresh
          </Button>
          <Button
            variant="outline"
            onClick={handleExport}
            disabled={users.length === 0}
          >
            <Download className="w-4 h-4 mr-2" />
            Export
          </Button>
          <Button onClick={() => setIsInviting(true)}>
            <UserPlus className="w-4 h-4 mr-2" />
            Invite User
          </Button>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white border border-gray-200 rounded-lg p-4">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Search Users
            </label>
            <div className="relative">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-4 h-4" />
              <Input
                type="text"
                placeholder="Search by email or name..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-10"
              />
            </div>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Role Filter
            </label>
            <div className="relative">
              <Filter className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-4 h-4" />
              <Select
                value={roleFilter}
                onValueChange={setRoleFilter}
              >
                <option value="all">All Roles</option>
                <option value={USER_ROLES.ADMIN}>Admin</option>
                <option value={USER_ROLES.ACCOUNTANT}>Accountant</option>
                <option value={USER_ROLES.USER}>User</option>
              </Select>
            </div>
          </div>
          <div className="flex items-end">
            <div className="text-sm text-gray-600">
              <span className="font-medium">{filteredUsers.length}</span> users found
            </div>
          </div>
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
        <div className="bg-white border border-gray-200 rounded-lg p-6">
          <div className="flex items-center">
            <Users className="w-8 h-8 text-blue-500 mr-3" />
            <div>
              <p className="text-sm font-medium text-gray-600">Total Users</p>
              <p className="text-2xl font-bold text-gray-900">{users.length}</p>
            </div>
          </div>
        </div>
        <div className="bg-white border border-gray-200 rounded-lg p-6">
          <div className="flex items-center">
            <Crown className="w-8 h-8 text-yellow-500 mr-3" />
            <div>
              <p className="text-sm font-medium text-gray-600">Admins</p>
              <p className="text-2xl font-bold text-gray-900">
                {users.filter(u => u.role === USER_ROLES.ADMIN).length}
              </p>
            </div>
          </div>
        </div>
        <div className="bg-white border border-gray-200 rounded-lg p-6">
          <div className="flex items-center">
            <Briefcase className="w-8 h-8 text-blue-500 mr-3" />
            <div>
              <p className="text-sm font-medium text-gray-600">Accountants</p>
              <p className="text-2xl font-bold text-gray-900">
                {users.filter(u => u.role === USER_ROLES.ACCOUNTANT).length}
              </p>
            </div>
          </div>
        </div>
        <div className="bg-white border border-gray-200 rounded-lg p-6">
          <div className="flex items-center">
            <UserIcon className="w-8 h-8 text-gray-500 mr-3" />
            <div>
              <p className="text-sm font-medium text-gray-600">Regular Users</p>
              <p className="text-2xl font-bold text-gray-900">
                {users.filter(u => u.role === USER_ROLES.USER).length}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Invite User Modal */}
      {isInviting && (
        <div className="bg-white border border-gray-200 rounded-lg p-6">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-lg font-semibold text-gray-900">Invite New User</h3>
            <Button variant="ghost" size="sm" onClick={() => setIsInviting(false)}>
              <X className="w-4 h-4" />
            </Button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Email Address
              </label>
              <Input
                type="email"
                placeholder="user@example.com"
                value={inviteEmail}
                onChange={(e) => setInviteEmail(e.target.value)}
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Role
              </label>
              <Select
                value={inviteRole}
                onValueChange={setInviteRole}
              >
                <option value={USER_ROLES.USER}>User</option>
                <option value={USER_ROLES.ACCOUNTANT}>Accountant</option>
                <option value={USER_ROLES.ADMIN}>Admin</option>
              </Select>
            </div>
          </div>
          <div className="flex justify-end space-x-3 mt-4">
            <Button variant="outline" onClick={() => setIsInviting(false)}>
              Cancel
            </Button>
            <Button 
              onClick={handleInviteUser}
              disabled={!inviteEmail || addUserMutation.isPending}
            >
              <Mail className="w-4 h-4 mr-2" />
              Send Invitation
            </Button>
          </div>
        </div>
      )}

      {/* Users List */}
      <div className="bg-white border border-gray-200 rounded-lg overflow-hidden">
        <div className="px-6 py-4 border-b border-gray-200">
          <h2 className="text-lg font-semibold text-gray-900">Organization Users</h2>
        </div>
        
        {isLoading ? (
          <div className="p-8 text-center">
            <RefreshCw className="w-8 h-8 text-blue-500 animate-spin mx-auto mb-4" />
            <p className="text-gray-600">Loading users...</p>
          </div>
        ) : filteredUsers.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-gray-200">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    User
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Role
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Permissions
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Status
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Joined
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-gray-200">
                {filteredUsers.map((user) => (
                  <tr key={user.id} className="hover:bg-gray-50">
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="flex items-center">
                        <div className="flex-shrink-0 h-10 w-10">
                          <div className="h-10 w-10 rounded-full bg-gray-300 flex items-center justify-center">
                            <UserIcon className="w-5 h-5 text-gray-600" />
                          </div>
                        </div>
                        <div className="ml-4">
                          <div className="text-sm font-medium text-gray-900">
                            {user.full_name || 'Unnamed User'}
                          </div>
                          <div className="text-sm text-gray-500">{user.email}</div>
                        </div>
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      {editingUser === user.id ? (
                        <Select
                          value={editForm.role || user.role}
                          onValueChange={(value) => setEditForm({...editForm, role: value as any})}
                        >
                          <option value={USER_ROLES.USER}>User</option>
                          <option value={USER_ROLES.ACCOUNTANT}>Accountant</option>
                          <option value={USER_ROLES.ADMIN}>Admin</option>
                        </Select>
                      ) : (
                        <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${getRoleColor(user.role)}`}>
                          {getRoleIcon(user.role)}
                          <span className="ml-1 capitalize">{user.role}</span>
                        </span>
                      )}
                    </td>
                    <td className="px-6 py-4">
                      <div className="text-xs text-gray-500 max-w-xs truncate">
                        {getPermissionSummary(user.role)}
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${getStatusColor('active')}`}>
                        active
                      </span>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                      {user.created_at?.toLocaleDateString() || 'Unknown'}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm font-medium space-x-2">
                      {editingUser === user.id ? (
                        <>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={handleSaveUser}
                            disabled={updateRoleMutation.isPending}
                          >
                            <Check className="w-4 h-4 mr-1" />
                            Save
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => {
                              setEditingUser(null);
                              setEditForm({});
                            }}
                          >
                            <X className="w-4 h-4 mr-1" />
                            Cancel
                          </Button>
                        </>
                      ) : (
                        <>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => handleEditUser(user)}
                          >
                            <Edit3 className="w-4 h-4 mr-1" />
                            Edit
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => handleRemoveUser(user.id)}
                            disabled={removeUserMutation.isPending}
                            className="text-red-600 hover:text-red-800"
                          >
                            <Trash2 className="w-4 h-4 mr-1" />
                            Remove
                          </Button>
                        </>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="p-8 text-center">
            <Users className="w-12 h-12 text-gray-400 mx-auto mb-4" />
            <p className="text-gray-600">No users found matching your criteria.</p>
          </div>
        )}
      </div>

      {/* Role Permissions Reference */}
      <div className="bg-white border border-gray-200 rounded-lg p-6">
        <h3 className="text-lg font-semibold text-gray-900 mb-4">Role Permissions Reference</h3>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {Object.entries(USER_PERMISSIONS).map(([role, permissions]) => (
            <div key={role} className="border border-gray-200 rounded-lg p-4">
              <div className="flex items-center mb-3">
                {getRoleIcon(role)}
                <h4 className="font-medium text-gray-900 ml-2 capitalize">{role}</h4>
              </div>
              <ul className="text-sm text-gray-600 space-y-1">
                {permissions.slice(0, 5).map((permission) => (
                  <li key={permission} className="flex items-center">
                    <Check className="w-3 h-3 text-green-500 mr-2 flex-shrink-0" />
                    {permission.replace(/[_:]/g, ' ')}
                  </li>
                ))}
                {permissions.length > 5 && (
                  <li className="text-xs text-gray-500 italic">
                    +{permissions.length - 5} more permissions
                  </li>
                )}
              </ul>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}