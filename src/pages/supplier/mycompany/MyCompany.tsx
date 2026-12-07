import { useState, useEffect } from 'react';
import { ChevronRight, Truck, UserPlus, User, ChevronDown } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { PageHeader } from '@/components/layout/PageHeader';
import AssignRoleOverlay from './AssignRoleOverlay';
import BusinessPreferences from './BusinessPreferences';
import DeliveryDaysAndCutoff from './DeliveryDaysAndCutoff';
import AddTeamMember from './AddTeamMember';
import AssignRoles from './AssignRoles';
import { supabase } from '@/lib/supabase/client';

// --- TYPES ---
interface TeamMember {
  id: string;
  name: string;
  role: string;
  status: string;
  email: string | null;
  phone: string;
  isYou: boolean;
}

interface CompanyProfile {
  name: string;
  logoUrl: string | null;
}

type ActivePanel =
  | 'business-preferences'
  | 'delivery-cutoff'
  | 'add-team-member'
  | 'assign-roles'
  | null;

// --- COMPONENT ---
export default function MyCompany() {
  const navigate = useNavigate();

  const [profile, setProfile] = useState<CompanyProfile | null>(null);
  const [profileLoading, setProfileLoading] = useState(true);
  const [isInternal, setIsInternal] = useState(false);

  const [teamMembers, setTeamMembers] = useState<TeamMember[]>([]);
  const [teamLoading, setTeamLoading] = useState(true);
  const [isOverlayOpen, setOverlayOpen] = useState(false);
  const [selectedMember, setSelectedMember] = useState<TeamMember | null>(null);

  // null = full page; anything else = 60/40 split
  const [activePanel, setActivePanel] = useState<ActivePanel>(null);

  useEffect(() => {
    loadAll();
  }, []);

  const loadAll = async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      setProfileLoading(false);
      setTeamLoading(false);
      return;
    }

    const { data: business } = await supabase
      .from('businesses')
      .select('id, name, logo_url')
      .eq('user_id', user.id)
      .single();

    if (!business) {
      setProfileLoading(false);
      setTeamLoading(false);
      return;
    }

    const { data: supplier } = await supabase
      .from('suppliers')
      .select('name, logo, is_internal')
      .eq('business_id', business.id)
      .single();

    setProfile({
      name: supplier?.name || business.name,
      logoUrl: supplier?.logo || business.logo_url || null,
    });
    setIsInternal(supplier?.is_internal ?? false);
    setProfileLoading(false);

    const { data: members } = await supabase
      .from('team_members')
      .select('id, name, role, status, email, phone, user_id')
      .eq('business_id', business.id)
      .order('created_at', { ascending: true });

    if (members) {
      setTeamMembers(
        members.map((m) => ({
          id: m.id,
          name: m.name,
          role: m.role,
          status: m.status,
          email: m.email,
          phone: m.phone,
          isYou: m.user_id === user.id,
        }))
      );
    }
    setTeamLoading(false);
  };

  // --- NAVIGATION ---
  const handleNavigateToEdit = () => {
    if (window.innerWidth >= 1024) {
      setActivePanel('business-preferences');
    } else {
      navigate('/supplier/mycompany/business-preferences');
    }
  };

  const handleNavigateToAddTeamMember = () => {
    if (window.innerWidth >= 1024) {
      setActivePanel('add-team-member');
    } else {
      navigate('/supplier/mycompany/add-team-member');
    }
  };

  const handleNavigateToAssignRoles = () => {
    if (window.innerWidth >= 1024) {
      setActivePanel('assign-roles');
    } else {
      navigate('/supplier/mycompany/assign-roles');
    }
  };

  const handleNavigateToDeliveryAndCutoff = () => {
    if (window.innerWidth >= 1024) {
      setActivePanel('delivery-cutoff');
    } else {
      navigate('/supplier/mycompany/delivery-days-cutoff');
    }
  };

  const closePanel = () => setActivePanel(null);

  // --- TEAM ---
  const handleMemberClick = (member: TeamMember) => {
    if (member.isYou) return;
    setSelectedMember(member);
    setOverlayOpen(true);
  };

  const handleAssignRole = (memberId: string, newRole: string) => {
    setTeamMembers((prev) =>
      prev.map((m) => (m.id === memberId ? { ...m, role: newRole } : m))
    );
    setOverlayOpen(false);
    setSelectedMember(null);
  };

  const getStatusBadgeClass = (status: string) => {
    switch (status) {
      case 'active':   return 'bg-green-100 text-green-700';
      case 'pending':  return 'bg-yellow-100 text-yellow-700';
      case 'inactive': return 'bg-red-100 text-red-600';
      default:         return 'bg-gray-100 text-gray-700';
    }
  };

  // --- SHARED MAIN CONTENT ---
  const MainContent = (
    <div>
      <PageHeader title="My Company" />
      <div className="px-4 md:px-8 py-6 md:py-8">
        <h2 className="text-2xl md:text-3xl lg:text-4xl text-gray-900 font-normal mb-4 md:mb-6">
          Company profile
        </h2>

        <button
          onClick={handleNavigateToEdit}
          className={`w-full bg-white border rounded-lg p-3 md:p-4 lg:p-5 mb-4 md:mb-6 flex items-center gap-3 md:gap-4 hover:bg-gray-50 active:bg-gray-100 transition-colors ${
            activePanel === 'business-preferences'
              ? 'border-green-500 ring-2 ring-green-100'
              : 'border-gray-200'
          }`}
        >
          <div className="w-14 md:w-16 lg:w-20 h-14 md:h-16 lg:h-20 rounded-full bg-orange-100 flex items-center justify-center overflow-hidden flex-shrink-0">
            {profileLoading ? (
              <div className="w-full h-full rounded-full bg-gray-200 animate-pulse" />
            ) : profile?.logoUrl ? (
              <img src={profile.logoUrl} alt="Company logo" className="w-full h-full object-cover rounded-full" />
            ) : (
              <div className="w-12 md:w-14 lg:w-16 h-12 md:h-14 lg:h-16 rounded-full border-2 border-orange-800 flex items-center justify-center">
                <span className="text-orange-800 text-[7px] md:text-xs lg:text-sm font-medium text-center leading-tight">
                  {profile?.name ? profile.name.split(' ').slice(0, 3).join('\n') : '...'}
                </span>
              </div>
            )}
          </div>

          {profileLoading ? (
            <div className="h-5 bg-gray-200 rounded w-32 animate-pulse flex-1" />
          ) : (
            <span className="text-base md:text-lg lg:text-xl text-gray-900 flex-1 text-left truncate">
              {profile?.name || 'My Company'}
            </span>
          )}

          <ChevronRight className="w-5 md:w-6 h-5 md:h-6 text-gray-400 flex-shrink-0" />
        </button>

        {isInternal && (
          <button
            onClick={handleNavigateToDeliveryAndCutoff}
            className={`w-full bg-gray-50 border rounded-lg p-3 md:p-4 lg:p-5 mb-6 md:mb-8 flex items-center gap-3 md:gap-4 hover:bg-gray-100 active:bg-gray-200 transition-colors ${
              activePanel === 'delivery-cutoff'
                ? 'border-green-500 ring-2 ring-green-100'
                : 'border-gray-200'
            }`}
          >
            <Truck className="w-10 md:w-12 lg:w-14 h-10 md:h-12 lg:h-14 text-gray-700 flex-shrink-0" />
            <span className="text-base md:text-lg lg:text-xl text-gray-900 flex-1 text-left">
              Delivery days & cut off times
            </span>
            <ChevronRight className="w-5 md:w-6 h-5 md:h-6 text-gray-400 flex-shrink-0" />
          </button>
        )}

        <h2 className="text-2xl md:text-3xl lg:text-4xl text-gray-900 font-normal mb-4 md:mb-6">
          Company team
        </h2>

        <button
          onClick={handleNavigateToAddTeamMember}
          className={`w-full bg-green-50 rounded-lg p-3 md:p-4 lg:p-5 mb-3 md:mb-4 flex items-center gap-3 md:gap-4 hover:bg-green-100 active:bg-green-200 transition-colors ${
            activePanel === 'add-team-member' ? 'ring-2 ring-green-400' : ''
          }`}
        >
          <div className="w-14 md:w-16 lg:w-20 h-14 md:h-16 lg:h-20 rounded-full bg-green-600 flex items-center justify-center flex-shrink-0">
            <UserPlus className="w-6 md:w-8 lg:w-10 h-6 md:h-8 lg:h-10 text-white" />
          </div>
          <span className="text-base md:text-lg lg:text-xl text-gray-800 flex-1 text-left">
            Add team member
          </span>
        </button>

        <div className="space-y-3 md:space-y-4 mb-4 md:mb-6">
          {teamLoading ? (
            [1, 2].map((i) => (
              <div key={i} className="w-full bg-white border border-gray-200 rounded-lg p-3 md:p-4 lg:p-5 flex items-center gap-3 md:gap-4 animate-pulse">
                <div className="w-14 md:w-16 lg:w-20 h-14 md:h-16 lg:h-20 rounded-full bg-gray-200 flex-shrink-0" />
                <div className="flex-1 space-y-2">
                  <div className="h-4 bg-gray-200 rounded w-32" />
                  <div className="h-3 bg-gray-200 rounded w-20" />
                </div>
                <div className="h-6 bg-gray-200 rounded-full w-16" />
              </div>
            ))
          ) : teamMembers.length === 0 ? (
            <p className="text-gray-400 text-sm text-center py-4">No team members yet.</p>
          ) : (
            teamMembers.map((member) => (
              <button
                key={member.id}
                onClick={() => handleMemberClick(member)}
                disabled={member.isYou}
                className="w-full bg-white border border-gray-200 rounded-lg p-3 md:p-4 lg:p-5 flex items-center gap-3 md:gap-4 hover:bg-gray-50 transition-colors disabled:cursor-default"
              >
                <div className="w-14 md:w-16 lg:w-20 h-14 md:h-16 lg:h-20 rounded-full bg-gray-200 flex items-center justify-center flex-shrink-0">
                  <User className="w-8 h-8 text-gray-500" />
                </div>
                <div className="flex-1 min-w-0 text-left">
                  <span className="text-base md:text-lg lg:text-xl text-gray-900 block truncate">
                    {member.name}
                    {member.isYou && <span className="ml-2 text-xs text-gray-400">(You)</span>}
                  </span>
                  {member.email && (
                    <span className="text-xs text-gray-400 truncate block">{member.email}</span>
                  )}
                </div>
                <span className="px-3 md:px-4 py-1 md:py-1.5 bg-gray-100 text-gray-700 rounded-full text-xs md:text-sm flex-shrink-0">
                  {member.role}
                </span>
                <span className={`px-3 py-1 rounded-full text-xs flex-shrink-0 ${getStatusBadgeClass(member.status)}`}>
                  {member.status}
                </span>
                {!member.isYou && (
                  <ChevronDown className="w-5 md:w-6 h-5 md:h-6 text-gray-400 flex-shrink-0" />
                )}
              </button>
            ))
          )}
        </div>

        <button
          onClick={handleNavigateToAssignRoles}
          className={`w-full bg-white border rounded-lg p-3 md:p-4 lg:p-5 flex items-center justify-between hover:bg-gray-50 active:bg-gray-100 transition-colors ${
            activePanel === 'assign-roles'
              ? 'border-green-500 ring-2 ring-green-100'
              : 'border-gray-200'
          }`}
        >
          <span className="text-base md:text-lg lg:text-xl text-gray-900">Assign roles</span>
          <ChevronRight className="w-5 md:w-6 h-5 md:h-6 text-gray-400 flex-shrink-0" />
        </button>
      </div>
    </div>
  );

  const Overlay = selectedMember ? (
    <AssignRoleOverlay
      isOpen={isOverlayOpen}
      onClose={() => setOverlayOpen(false)}
      member={selectedMember}
      onAssignRole={handleAssignRole}
    />
  ) : null;

  // --- RIGHT PANEL ---
  const renderRightPanel = () => {
    switch (activePanel) {
      case 'business-preferences':
        return <BusinessPreferences embedded onBack={closePanel} />;
      case 'delivery-cutoff':
        return <DeliveryDaysAndCutoff embedded onBack={closePanel} />;
      case 'add-team-member':
        return (
          <AddTeamMember
            embedded
            onBack={closePanel}
            onSuccess={() => { loadAll(); closePanel(); }}
          />
        );
      case 'assign-roles':
        return <AssignRoles embedded onBack={closePanel} />;
      default:
        return null;
    }
  };

  return (
    <>
      {/* ── MOBILE: unchanged full-page layout ── */}
      <div className="lg:hidden">
        {MainContent}
        {Overlay}
      </div>

      {/* ── DESKTOP ── */}
      <div className="hidden lg:block">
        {activePanel === null ? (
          /* Full page — no panel open */
          <div>
            {MainContent}
            {Overlay}
          </div>
        ) : (
          /* 60/40 split — panel is open */
          <div className="flex h-screen overflow-hidden">
            {/* Left 60% */}
            <div className="w-[60%] border-r border-gray-200 overflow-y-auto flex-shrink-0">
              {MainContent}
              {Overlay}
            </div>

            {/* Right 40% — white background */}
            <div className="w-[40%] bg-white overflow-y-auto flex-shrink-0">
              {renderRightPanel()}
            </div>
          </div>
        )}
      </div>
    </>
  );
}