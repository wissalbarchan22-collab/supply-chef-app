import React from 'react';
import { X } from 'lucide-react';

type MemberRole = 'Admin' | 'Sales rep';

interface Role {
  id: MemberRole;
  name: string;
  description: string;
}

interface AssignRoleOverlayProps {
  isOpen: boolean;
  onClose: () => void;
  member: any;
  onAssignRole: (memberId: any, roleId: MemberRole) => void;
}

const roles: Role[] = [
  {
    id: 'Admin',
    name: 'Admin',
    description: 'Full access to all features and settings.',
  },
  {
    id: 'Sales rep',
    name: 'Sales rep',
    description: 'Reply to messages and confirm orders that assigned to.',
  },
];

export default function AssignRoleOverlay({
  isOpen,
  onClose,
  member,
  onAssignRole,
}: AssignRoleOverlayProps) {
  if (!isOpen) return null;

  const handleRoleSelection = (roleId: MemberRole) => {
    onAssignRole(member.id, roleId);
    onClose();
  };

  return (
    <>
      <div className="fixed inset-0 bg-black/25 z-40" onClick={onClose} />
      <div className="fixed bottom-0 left-0 right-0 bg-white rounded-t-lg shadow-lg p-6 z-50 max-w-lg mx-auto">
        <div className="flex justify-between items-center mb-6">
          <h2 className="text-xl font-semibold">Assign role to your member</h2>
          <button onClick={onClose} className="p-1">
            <X className="w-6 h-6 text-gray-700" />
          </button>
        </div>
        <div className="space-y-4">
          {roles.map((role) => (
            <button
              key={role.id}
              onClick={() => handleRoleSelection(role.id)}
              className={`w-full text-left p-4 rounded-lg border-2 flex items-center justify-between transition-all ${
                member.role === role.id
                  ? 'border-green-600 bg-white'
                  : 'border-gray-200 bg-white'
              }`}
            >
              <div>
                <h3 className="font-semibold text-gray-900">{role.name}</h3>
                <p className="text-sm text-gray-600">{role.description}</p>
              </div>
              <div
                className={`w-6 h-6 rounded-full border-2 flex items-center justify-center ${
                  member.role === role.id
                    ? 'border-green-600 bg-green-600'
                    : 'border-gray-400'
                }`}
              >
                {member.role === role.id && (
                  <div className="w-3 h-3 rounded-full bg-white" />
                )}
              </div>
            </button>
          ))}
        </div>
      </div>
    </>
  );
}