import { useState, useEffect } from 'react';
import { ArrowLeft, Search, Trash2 } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useBusiness } from '../../../lib/context/BusinessContext';
import { TeamService, TeamMember } from '../../../lib/services/team';

interface Role {
  id: 'admin';
  title: string;
  description: string;
}

interface AssignRolesProps {
  /** Render inside a parent panel (no full-screen layout). */
  embedded?: boolean;
  /** Called when the user navigates back / closes the panel. */
  onClose?: () => void;
}

export default function AssignRoles({ embedded = false, onClose }: AssignRolesProps) {
  const navigate = useNavigate();
  const { t } = useTranslation();
  const { activeBusiness } = useBusiness();
  const [teamMembers, setTeamMembers] = useState<TeamMember[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchTeamMembers = async () => {
      if (!activeBusiness) return;
      setLoading(true);
      try {
        const members = await TeamService.getTeamMembers(activeBusiness.id);
        setTeamMembers(members);
      } catch (error) {
        console.error('Failed to fetch team members', error);
      } finally {
        setLoading(false);
      }
    };
    fetchTeamMembers();
  }, [activeBusiness]);

  const roles: Role[] = [
    {
      id: 'admin',
      title: t('assignRoles.roles.admin.title'),
      description: t('assignRoles.roles.admin.description'),
    },
  ];

  const handleRoleChange = async (memberId: string, roleId: Role['id']) => {
    try {
      await TeamService.updateTeamMemberRole(memberId, roleId);
      setTeamMembers((prev) =>
        prev.map((m) => (m.id === memberId ? { ...m, role: roleId } : m))
      );
    } catch (error) {
      console.error('Failed to update role', error);
    }
  };

  const handleDeleteMember = async (memberId: string) => {
    if (window.confirm(t('assignRoles.confirmDelete'))) {
      try {
        await TeamService.deleteTeamMember(memberId);
        setTeamMembers((prev) => prev.filter((m) => m.id !== memberId));
      } catch (error) {
        console.error('Failed to delete team member', error);
      }
    }
  };

  const handleBack = () => {
    if (embedded && onClose) {
      onClose();
    } else {
      navigate(-1);
    }
  };

  const rootClass = embedded
    ? 'flex flex-col h-full bg-white overflow-hidden'
    : 'min-h-screen bg-white';

  if (loading) {
    return (
      <div className={`${rootClass} flex items-center justify-center`}>
        <div className="w-8 h-8 border-4 border-green-500 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className={rootClass}>
      {/* Header */}
      <header className="shrink-0 sticky top-0 z-10 bg-white px-4 py-3 flex items-center justify-between border-b border-[#E5E7EB]">
        <div className="flex items-center gap-4">
          <button onClick={handleBack} className="text-[#111827]">
            <ArrowLeft className="w-6 h-6" />
          </button>
          <h1 className="text-[20px] leading-[28px] font-medium text-[#111827]">
            {t('assignRoles.title')}
          </h1>
        </div>
        <button>
          <Search className="w-6 h-6 text-[#111827]" />
        </button>
      </header>

      {/* Scrollable body */}
      <div className="flex-1 overflow-y-auto px-4 pt-6 pb-8">
        {teamMembers.map((member) => (
          <div key={member.id} className="mb-6">
            <div className="flex items-center justify-between mb-6">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-full bg-gray-200" />
                <span className="font-switzer text-[17px] leading-5 text-[#111827]">
                  {member.name}
                </span>
              </div>
              <button
                onClick={() => handleDeleteMember(member.id)}
                className="text-[#991B1B]"
              >
                <Trash2 className="w-6 h-6" />
              </button>
            </div>

            <div className="space-y-5">
              {roles.map((role) => (
                <button
                  key={role.id}
                  onClick={() => handleRoleChange(member.id, role.id)}
                  className={`w-full h-[73px] flex items-center justify-between p-4 rounded-lg border-2 transition-colors ${
                    member.role === role.id
                      ? 'border-[#1D5E23] bg-[#F6F7F6]'
                      : 'border-[#EBEDEC] bg-[#F6F7F6]'
                  }`}
                >
                  <div className="flex flex-col items-start">
                    <span className="font-switzer text-[17px] leading-5 text-[#111827]">
                      {role.title}
                    </span>
                    <span className="font-switzer text-[12px] leading-[15px] text-[#586159]">
                      {role.description}
                    </span>
                  </div>
                  <div
                    className={`w-6 h-6 rounded-full border-2 ${
                      member.role === role.id
                        ? 'border-[#1D5E23] bg-[#1D5E23]'
                        : 'border-[#D1D5DB]'
                    }`}
                  >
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
        ))}
      </div>
    </div>
  );
}