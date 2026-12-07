
import React from 'react';
import { Eye, MessageSquare, ChefHat, Settings } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { TeamService, TeamMember } from '../lib/services/team';

type MemberRole = 'owner' | 'admin' | 'staff' | 'chef' | 'contributor';

interface Role {
  id: MemberRole;
  title: string;
  description: string;
  icon: React.ReactNode;
}

interface AssignRoleOverlayProps {
  isOpen: boolean;
  onClose: () => void;
  member: TeamMember;
  onAssignRole: (memberId: string, roleId: MemberRole) => void;
}

export default function AssignRoleOverlay({
  isOpen,
  onClose,
  member,
  onAssignRole
}: AssignRoleOverlayProps) {
  const { t } = useTranslation();

  const roles: Role[] = [
    {
      id: 'contributor',
      title: t('assignRoles.roles.contributor.title'),
      description: t('assignRoles.roles.contributor.description'),
      icon: <Eye className="w-5 h-5 text-[#3B403C]" />
    },
    {
      id: 'staff',
      title: t('assignRoles.roles.staff.title'),
      description: t('assignRoles.roles.staff.description'),
      icon: <MessageSquare className="w-5 h-5 text-[#3B403C]" />
    },
    {
      id: 'chef',
      title: t('assignRoles.roles.chef.title'),
      description: t('assignRoles.roles.chef.description'),
      icon: <ChefHat className="w-5 h-5 text-[#3B403C]" />
    }
  ];

  if (member && member.role && !member.role.toLowerCase().includes('owner')) {
    roles.push({
      id: 'admin',
      title: t('assignRoles.roles.admin.title'),
      description: t('assignRoles.roles.admin.description'),
      icon: <Settings className="w-5 h-5 text-[#3B403C]" />
    });
  }
  
  const handleRoleSelection = async (roleId: MemberRole) => {
    try {
      await TeamService.updateTeamMember(member.id, { role: roleId });
      onAssignRole(member.id, roleId);
      onClose();
    } catch (error) {
      console.error("Failed to assign role", error);
    }
  };

  if (!isOpen) return null;

  return (
    <>
      <div 
        className="fixed inset-0 bg-black/25 z-40"
        onClick={onClose}
      />

      <div className="fixed inset-x-0 bottom-0 z-50 bg-white rounded-t-[24px] max-h-[90vh] overflow-y-auto animate-slide-up">
        <div className="w-12 h-1 bg-gray-300 rounded-full mx-auto my-3" />
        
        <div className="p-4">
          <h2 className="font-switzer text-[18px] leading-[22.5px] font-medium text-[#3B403C] mb-6 text-center">
            {t('assignRoles.title')}
          </h2>

          <div className="space-y-5">
            {roles.map((role) => (
              <button
                key={role.id}
                onClick={() => handleRoleSelection(role.id)}
                className={`w-full h-[73px] flex items-center justify-between p-4 rounded-lg border transition-colors ${
                  member.role === role.id
                    ? 'border-[#22C55E] bg-[#F0FDF4]'
                    : 'border-[#EBEDEC] bg-[#F6F7F6]'
                }`}
              >
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-lg bg-white flex items-center justify-center">
                    {role.icon}
                  </div>
                  <div className="text-left">
                    <h3 className="font-switzer text-[16px] leading-5 font-medium text-[#3B403C]">
                      {role.title}
                    </h3>
                    <p className="font-switzer text-[12px] leading-[15px] text-[#586159]">
                      {role.description}
                    </p>
                  </div>
                </div>
                <div className={`w-6 h-6 rounded-full border-2 ${
                  member.role === role.id
                    ? 'border-[#22C55E] bg-[#22C55E]'
                    : 'border-[#D1D5DB]'
                }`}>
                  {member.role === role.id && (
                    <svg viewBox="0 0 24 24" fill="none" className="w-full h-full text-white">
                      <path 
                        d="M20 6L9 17L4 12" 
                        stroke="currentColor" 
                        strokeWidth="2" 
                        strokeLinecap="round" 
                        strokeLinejoin="round"
                      />
                    </svg>
                  )}
                </div>
              </button>
            ))}
          </div>
        </div>
      </div>
    </>
  );
}
