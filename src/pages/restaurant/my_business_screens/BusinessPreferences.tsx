import { useState, useEffect, useCallback, useRef } from 'react';
import { ArrowLeft, ChevronRight } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import SwitchBusinessOverlay from '../../../components/SwitchBusinessOverlay';
import AssignRoleOverlay from '../../../components/AssignRoleOverlay';
import { useBusiness } from '../../../lib/context/BusinessContext';
import { useAuth } from '../../../lib/context/AuthContext';
import { TeamService, TeamMember } from '../../../lib/services/team';
import { useTranslation } from 'react-i18next';
import { useOnFocus } from '../../../hooks/useOnFocus';
import AddBusiness from './AddBusiness';
import AddTeamMember from './AddTeamMember';
import AssignRoles from './AssignRoles';
import BusinessInfo from './BusinessInfo';

// Which panel is open in the right column
type ActivePanel =
  | 'add-business'
  | 'business-info'
  | 'add-team-member'
  | 'assign-roles'
  | null;

export default function BusinessPreferences() {
  const navigate = useNavigate();
  const { t } = useTranslation();
  const { user } = useAuth();
  const { activeBusiness, businesses, setActiveBusiness, loading: businessLoading } = useBusiness();
  const [teamMembers, setTeamMembers] = useState<TeamMember[]>([]);
  const [loadingTeam, setLoadingTeam] = useState(true);
  const [showSwitchBusiness, setShowSwitchBusiness] = useState(false);
  const [showAssignRole, setShowAssignRole] = useState(false);
  const [selectedMember, setSelectedMember] = useState<TeamMember | null>(null);
  const [activePanel, setActivePanel] = useState<ActivePanel>(null);
  const isFetching = useRef(false);

  const fetchTeamMembers = useCallback(async () => {
    if (activeBusiness && !isFetching.current) {
      isFetching.current = true;
      setLoadingTeam(true);
      try {
        const members = await TeamService.getTeamMembers(activeBusiness.id);
        setTeamMembers(members);
      } catch (error) {
        console.error('Failed to fetch team members', error);
      } finally {
        setLoadingTeam(false);
        isFetching.current = false;
      }
    }
  }, [activeBusiness]);

  useEffect(() => {
    fetchTeamMembers();
  }, [fetchTeamMembers]);

  useOnFocus(fetchTeamMembers);

  const handleBusinessSelect = (businessId: string) => {
    const selected = businesses.find((b) => b.id === businessId);
    if (selected) setActiveBusiness(selected);
    setShowSwitchBusiness(false);
  };

  const handleMemberClick = (member: TeamMember) => {
    setSelectedMember(member);
    setShowAssignRole(true);
  };

  const handleAssignRole = async (memberId: string, roleId: string) => {
    setTeamMembers((prev) =>
      prev.map((m) => (m.id === memberId ? { ...m, role: roleId } : m))
    );
  };

  // Open a right panel — or navigate on mobile
  const openPanel = (panel: ActivePanel) => {
    if (typeof window !== 'undefined' && window.innerWidth < 768) {
      // Mobile: keep original navigation
      const routes: Record<NonNullable<ActivePanel>, string> = {
        'add-business': '/restaurant/my_business_screens/add-business',
        'business-info': '/restaurant/my_business_screens/business-info',
        'add-team-member': '/restaurant/my_business_screens/add-team-member',
        'assign-roles': '/restaurant/my_business_screens/assign-roles',
      };
      if (panel) navigate(routes[panel]);
    } else {
      setActivePanel(panel);
    }
  };

  const closePanel = () => setActivePanel(null);

  if (businessLoading) {
    return <div>{t('businessPreferences.loading')}</div>;
  }

  // ── Right panel renderer ──────────────────────────────────────────────────
  const renderRightPanel = () => {
    switch (activePanel) {
      case 'add-business':
        return (
          <AddBusiness
            embedded
            onClose={closePanel}
            onSaved={() => {
              closePanel();
            }}
          />
        );
      case 'business-info':
        return (
          <BusinessInfo
            embedded
            onClose={closePanel}
            onSaved={() => {
              closePanel();
            }}
          />
        );
      case 'add-team-member':
        return (
          <AddTeamMember
            embedded
            onClose={closePanel}
            onSaved={() => {
              fetchTeamMembers();
              closePanel();
            }}
          />
        );
      case 'assign-roles':
        return (
          <AssignRoles
            embedded
            onClose={closePanel}
          />
        );
      default:
        return null;
    }
  };

  // ── Shared left panel content ─────────────────────────────────────────────
  const leftContent = (
    <>
      <div className="w-full">
        <h2 className="font-switzer text-[20px] leading-[25px] font-medium text-[#181B18] mb-4 px-4 pt-6">
          {t('businessPreferences.businessManagement')}
        </h2>

        {/* Add new business */}
        <div
          onClick={() => openPanel('add-business')}
          className="w-full h-[72px] flex items-center gap-3 px-4 bg-[#F1FCF1] border-b border-[#EBEDEC] cursor-pointer"
        >
          <div className="w-12 h-12 rounded-full bg-[#22972B] flex items-center justify-center">
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
              <path d="M12 5V19M5 12H19" stroke="white" strokeWidth="2" strokeLinecap="round" />
            </svg>
          </div>
          <span className="font-switzer text-[16px] leading-5 font-medium text-[#194E1E]">
            {t('businessPreferences.addNewBusiness')}
          </span>
        </div>

        {/* Active business */}
        {activeBusiness && (
          <div
            onClick={() => setShowSwitchBusiness(true)}
            className="w-full h-24 flex items-center justify-between px-4 py-6 border-b border-[#EBEDEC] cursor-pointer"
          >
            <div className="flex items-center gap-3">
              <img
                src={activeBusiness.logo_url || 'https://via.placeholder.com/50'}
                alt={activeBusiness.name}
                className="w-12 h-12 rounded-full object-cover"
              />
              <span className="font-switzer text-[18px] leading-[22.5px] font-medium text-[#3B403C]">
                {activeBusiness.name}
              </span>
            </div>
            <ChevronRight className="w-6 h-6 text-[#323532]" />
          </div>
        )}

        {/* Edit business info */}
        <div
          onClick={() => openPanel('business-info')}
          className="w-full h-14 flex items-center justify-between px-4 bg-[#F6F7F6] border-b border-[#EBEDEC] cursor-pointer"
        >
          <span className="font-switzer text-[16px] leading-5 font-medium text-[#3B403C]">
            {t('businessPreferences.editBusinessInfo')}
          </span>
          <ChevronRight className="w-6 h-6 text-[#3B403C]" />
        </div>
      </div>

      <div className="w-full">
        <h2 className="font-switzer text-[20px] leading-[25px] font-medium text-[#181B18] mb-4 px-4 mt-8">
          {t('businessPreferences.businessTeam')}
        </h2>

        {/* Add team member */}
        <div
          onClick={() => openPanel('add-team-member')}
          className="w-full h-[72px] flex items-center gap-3 px-4 bg-[#F1FCF1] cursor-pointer"
        >
          <div className="w-12 h-12 rounded-full bg-[#22972B] flex items-center justify-center">
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
              <path d="M17 21V19C17 17.9391 16.5786 16.9217 15.8284 16.1716C15.0783 15.4214 14.0609 15 13 15H5C3.93913 15 2.92172 15.4214 2.17157 16.1716C1.42143 16.9217 1 17.9391 1 19V21M23 21V19C22.9993 18.1137 22.7044 17.2528 22.1614 16.5523C21.6184 15.8519 20.8581 15.3516 20 15.13M16 3.13C16.8604 3.3503 17.623 3.8507 18.1676 4.55231C18.7122 5.25392 19.0078 6.11683 19.0078 7.005C19.0078 7.89317 18.7122 8.75608 18.1676 9.45769C17.623 10.1593 16.8604 10.6597 16 10.88M13 7C13 9.20914 11.2091 11 9 11C6.79086 11 5 9.20914 5 7C5 4.79086 6.79086 3 9 3C11.2091 3 13 4.79086 13 7Z" stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </div>
          <span className="font-switzer text-[16px] leading-5 font-medium text-[#1D5E23]">
            {t('businessPreferences.addTeamMember')}
          </span>
        </div>

        {loadingTeam ? (
          <div className="p-4 text-center">{t('businessPreferences.loadingTeam')}</div>
        ) : (
          teamMembers.map((member) => (
            <div
              key={member.id}
              onClick={() => handleMemberClick(member)}
              className="w-full h-[72px] flex items-center justify-between px-4 border-b border-[#EBEDEC] cursor-pointer"
            >
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-full bg-gray-200 flex items-center justify-center">
                  <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
                    <path d="M20 21V19C20 17.9391 19.5786 16.9217 18.8284 16.1716C18.0783 15.4214 17.0609 15 16 15H8C6.93913 15 5.92172 15.4214 5.17157 16.1716C4.42143 16.9217 4 17.9391 4 19V21M16 7C16 9.20914 14.2091 11 12 11C9.79086 11 8 9.20914 8 7C8 4.79086 9.79086 3 12 3C14.2091 3 16 4.79086 16 7Z" stroke="white" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                </div>
                <div className="flex items-center gap-3">
                  <span className="font-switzer text-[16px] leading-5 font-medium text-[#586159]">
                    {member.name}
                  </span>
                  <div className="px-2 py-1 rounded-2xl bg-[#EBEDEC] border border-[#D7DBD7]">
                    <span className="font-switzer text-xs leading-[15px] font-medium text-[#3B403C]">
                      {t(`roles.${member.role}.name`)}
                    </span>
                  </div>
                </div>
              </div>
              <ChevronRight className="w-6 h-6 text-[#323532]" />
            </div>
          ))
        )}
      </div>
    </>
  );

  // ── MOBILE layout (original behaviour) ───────────────────────────────────
  if (typeof window !== 'undefined' && window.innerWidth < 768) {
    return (
      <div className="min-h-screen bg-white flex flex-col">
        <header className="sticky top-0 z-10 bg-white px-4 py-3 flex items-center gap-4 border-b border-[#E5E7EB]">
          <button onClick={() => navigate(-1)} className="flex items-center gap-3">
            <ArrowLeft className="w-6 h-6 text-[#181B18]" />
          </button>
          <h1 className="text-[28px] leading-9 font-medium text-[#111827]">
            {t('businessPreferences.title')}
          </h1>
        </header>

        <div className="flex-1 overflow-y-auto">{leftContent}</div>

        <div className="sticky bottom-0 left-0 right-0 w-full h-[56px] bg-[#F6F7F6] border-t border-[#EBEDEC] px-4 flex items-center justify-between">
          <span className="font-switzer text-[16px] leading-5 font-medium text-[#3B403C]">
            {t('businessPreferences.assignRoles')}
          </span>
          <button
            onClick={() => navigate('/restaurant/my_business_screens/assign-roles')}
            className="text-[#3B403C]"
          >
            <ChevronRight className="w-6 h-6" />
          </button>
        </div>

        <SwitchBusinessOverlay
          isOpen={showSwitchBusiness}
          onClose={() => setShowSwitchBusiness(false)}
          onSelect={handleBusinessSelect}
        />
        {selectedMember && (
          <AssignRoleOverlay
            isOpen={showAssignRole}
            onClose={() => {
              setShowAssignRole(false);
              setSelectedMember(null);
            }}
            member={selectedMember}
            onAssignRole={handleAssignRole}
          />
        )}
      </div>
    );
  }

  // ── DESKTOP: 60/40 split ──────────────────────────────────────────────────
  return (
    <div className="flex h-screen overflow-hidden bg-white">

      {/* Left panel — 60% (full when no right panel open) */}
      <div
        className={`flex flex-col overflow-hidden transition-all duration-300 ${
          activePanel ? 'w-[60%]' : 'w-full'
        }`}
      >
        {/* Header */}
        <header className="shrink-0 sticky top-0 z-10 bg-white px-4 py-3 flex items-center gap-4 border-b border-[#E5E7EB]">
          <button onClick={() => navigate(-1)} className="flex items-center gap-3">
            <ArrowLeft className="w-6 h-6 text-[#181B18]" />
          </button>
          <h1 className="text-[28px] leading-9 font-medium text-[#111827]">
            {t('businessPreferences.title')}
          </h1>
        </header>

        {/* Scrollable list */}
        <div className="flex-1 overflow-y-auto">{leftContent}</div>

        {/* Assign roles footer — scoped to left panel, NOT fixed to viewport */}
        <div className="shrink-0 w-full h-[56px] bg-[#F6F7F6] border-t border-[#EBEDEC] px-4 flex items-center justify-between">
          <span className="font-switzer text-[16px] leading-5 font-medium text-[#3B403C]">
            {t('businessPreferences.assignRoles')}
          </span>
          <button
            onClick={() => openPanel('assign-roles')}
            className="text-[#3B403C]"
          >
            <ChevronRight className="w-6 h-6" />
          </button>
        </div>
      </div>

      {/* Right panel — 40%, only when a panel is active */}
      {activePanel && (
        <div className="w-[40%] border-l border-[#E5E7EB] flex flex-col overflow-hidden">
          {renderRightPanel()}
        </div>
      )}

      {/* Overlays (shared, work on top of either panel) */}
      <SwitchBusinessOverlay
        isOpen={showSwitchBusiness}
        onClose={() => setShowSwitchBusiness(false)}
        onSelect={handleBusinessSelect}
      />
      {selectedMember && (
        <AssignRoleOverlay
          isOpen={showAssignRole}
          onClose={() => {
            setShowAssignRole(false);
            setSelectedMember(null);
          }}
          member={selectedMember}
          onAssignRole={handleAssignRole}
        />
      )}
    </div>
  );
}