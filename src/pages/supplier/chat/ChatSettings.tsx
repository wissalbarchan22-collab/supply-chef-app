import { useState, useEffect, useCallback } from 'react';
import { ArrowLeft, ChevronRight, ChevronDown, UserPlus, User } from 'lucide-react';
import { useNavigate, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../../../lib/context/AuthContext';
import { useBusiness } from '../../../lib/context/BusinessContext';
import { supabase } from '../../../lib/supabase';
import AddTeamMemberPopup from '../../../components/chat/AddTeamMemberPopup';
import { TeamMember, TeamService } from '../../../lib/services/team';

interface CustomerDetails {
  id: string;
  name: string;
  address: string;
  logo_url: string | null;
}

// When embedded=true, rendered inside CustomersChat right panel.
// customerBusinessId is passed as prop instead of coming from useParams.
interface Props {
  embedded?: boolean;
  customerBusinessId?: string;  // passed from CustomersChat
  onClose?: () => void;         // back button in embedded mode
}

export default function ChatSettings({ embedded, customerBusinessId: propCustomerBusinessId, onClose }: Props = {}) {
  const navigate = useNavigate();
  const { t } = useTranslation();
  const { session } = useAuth();
  const { activeBusiness, loading: businessLoading } = useBusiness();

  // Standalone: read from URL. Embedded: use prop.
  const { chatId: paramChatId } = useParams<{ chatId: string }>();
  const customerBusinessId = propCustomerBusinessId ?? paramChatId;

  const [isPopupOpen,     setIsPopupOpen]     = useState(false);
  const [customerTeam,    setCustomerTeam]    = useState<TeamMember[]>([]);
  const [supplierTeam,    setSupplierTeam]    = useState<TeamMember[]>([]);
  const [customer,        setCustomer]        = useState<CustomerDetails | null>(null);
  const [pageLoading,     setPageLoading]     = useState(true);
  const [error,           setError]           = useState<string | null>(null);
  const [accountNumber,   setAccountNumber]   = useState('');
  const [expandedMembers, setExpandedMembers] = useState<Record<string, boolean>>({});

  const isLoading = businessLoading || pageLoading;

  const toggleMember = (id: string) =>
    setExpandedMembers(prev => ({ ...prev, [id]: !prev[id] }));

  const fetchData = useCallback(async () => {
    if (businessLoading || !activeBusiness?.id || !customerBusinessId) return;
    try {
      setPageLoading(true);
      const { data: rel, error: relError } = await supabase
        .from('supplier_customer_relationships')
        .select(`
          account_number,
          businesses!supplier_customer_relationships_customer_business_id_fkey(
            id, name, address, logo_url
          )
        `)
        .eq('supplier_business_id', activeBusiness.id)
        .eq('customer_business_id', customerBusinessId)
        .maybeSingle();

      if (relError) throw relError;
      if (!rel) throw new Error('Relationship not found.');

      const cb = rel.businesses;
      if (!cb) throw new Error('Customer business not found.');

      setCustomer({ id: cb.id, name: cb.name, address: cb.address, logo_url: cb.logo_url });
      setAccountNumber(rel.account_number || '');

      const [cTeam, sTeam] = await Promise.all([
        TeamService.getTeamMembers(customerBusinessId),
        TeamService.getTeamMembers(activeBusiness.id),
      ]);
      setCustomerTeam(cTeam);
      setSupplierTeam(sTeam);
    } catch (err: any) {
      setError(err.message || 'Failed to load settings');
    } finally {
      setPageLoading(false);
    }
  }, [activeBusiness, businessLoading, customerBusinessId]);

  useEffect(() => { fetchData(); }, [fetchData]);

  const handleAddTeamMember = async (newMember: any) => {
    if (!activeBusiness?.id) return;
    try {
      const { id, ...memberData } = newMember;
      await TeamService.addTeamMember({ ...memberData, business_id: activeBusiness.id, status: 'accepted' });
      fetchData();
    } catch (err) { console.error(err); }
  };

  const handleDeleteMember = async (memberId: string) => {
    if (!window.confirm(t('chatSettings.removeMemberConfirmation', 'Are you sure?'))) return;
    try {
      await TeamService.deleteTeamMember(memberId);
      setCustomerTeam(prev => prev.filter(m => m.id !== memberId));
      setSupplierTeam(prev => prev.filter(m => m.id !== memberId));
    } catch (err) { console.error(err); }
  };

  const handleBack = () => {
    if (embedded && onClose) onClose();
    else navigate(-1);
  };

  if (isLoading) return (
    <div className={`${embedded ? 'flex items-center justify-center h-full' : 'min-h-screen bg-white flex items-center justify-center'}`}>
      <div className="w-8 h-8 border-4 border-green-500 border-t-transparent rounded-full animate-spin" />
    </div>
  );

  if (error || !customer) return (
    <div className={`${embedded ? 'flex flex-col h-full' : 'min-h-screen bg-white'} flex items-center justify-center p-6 text-center`}>
      <div>
        <p className="text-red-500 mb-4">{error || 'Data not found'}</p>
        <button onClick={handleBack} className="text-green-600 font-medium flex items-center gap-2 justify-center">
          <ArrowLeft size={18} /> Go back
        </button>
      </div>
    </div>
  );

  return (
    <div className={embedded ? 'flex flex-col h-full overflow-hidden' : 'bg-white min-h-screen mx-auto w-full max-w-md md:max-w-2xl lg:max-w-4xl'}
      style={{ fontFamily: "'SF Pro Text', -apple-system, BlinkMacSystemFont, sans-serif", color: '#111' }}>

      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '16px 16px 14px', borderBottom: '1px solid #f0f0f0', backgroundColor: '#fff', position: 'sticky', top: 0, zIndex: 10 }}>
        <button onClick={handleBack} style={{ background: 'none', border: 'none', cursor: 'pointer', padding: 0, display: 'flex', alignItems: 'center' }}>
          <ArrowLeft size={22} color="#111" />
        </button>
        <span style={{ fontSize: 18, fontWeight: 600, color: '#111' }}>Chat settings</span>
      </div>

      {/* Scrollable content */}
      <div className={embedded ? 'flex-1 overflow-y-auto' : ''}>

        {/* Customer Row */}
        <div style={{ backgroundColor: '#f7f7f7', padding: '14px 16px', marginBottom: 20, cursor: 'pointer' }}
          onClick={() => navigate(`/supplier/customers/${customer.id}/edit`)}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
              <div style={{ width: 48, height: 48, borderRadius: '50%', background: 'linear-gradient(135deg, #4a1d5e, #7b3fa0)', display: 'flex', alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }}>
                {customer.logo_url
                  ? <img src={customer.logo_url} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                  : <span style={{ color: 'white', fontWeight: 'bold', fontSize: 18 }}>{customer.name.charAt(0).toUpperCase()}</span>}
              </div>
              <span style={{ fontSize: 16, fontWeight: 600, color: '#111' }}>{customer.name}</span>
            </div>
            <ChevronRight size={20} color="#999" />
          </div>
        </div>

        {/* Fields */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 px-4 mb-7">
          {[
            { label: 'Customer display name', value: customer.name },
            { label: 'Customer account number', value: accountNumber },
          ].map(f => (
            <div key={f.label} style={{ border: '1.5px solid #ccc', borderRadius: 8, padding: '10px 14px 12px', position: 'relative' }}>
              <label style={{ position: 'absolute', top: -10, left: 10, backgroundColor: '#fff', padding: '0 4px', fontSize: 12, color: '#555' }}>{f.label}</label>
              <input readOnly value={f.value} style={{ border: 'none', outline: 'none', width: '100%', fontSize: 15, color: '#111', background: 'transparent', padding: 0 }} />
            </div>
          ))}
        </div>

        {/* Supplier team */}
        <div style={{ padding: '0 16px 8px' }}>
          <h2 style={{ fontSize: 17, fontWeight: 700, color: '#111', marginBottom: 12 }}>{activeBusiness.name} team members</h2>
        </div>

        {/* Add member */}
        <div onClick={() => setIsPopupOpen(true)}
          style={{ display: 'flex', alignItems: 'center', gap: 14, padding: '12px 16px', backgroundColor: '#f0faf3', marginBottom: 2, cursor: 'pointer' }}>
          <div style={{ width: 42, height: 42, borderRadius: '50%', backgroundColor: '#22C55E', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <UserPlus size={20} color="#fff" />
          </div>
          <span style={{ fontSize: 15, color: '#22C55E', fontWeight: 500 }}>Add team member</span>
        </div>

        {/* Supplier team list */}
        {supplierTeam.map(member => (
          <div key={member.id}>
            <div
              style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '12px 16px', borderBottom: '1px solid #f0f0f0', cursor: member.user_id !== session?.user.id ? 'pointer' : 'default' }}
              onClick={() => member.user_id !== session?.user.id && toggleMember(member.id)}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
                <div style={{ width: 42, height: 42, borderRadius: '50%', backgroundColor: '#e0e0e0', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <User size={22} color="#999" />
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <span style={{ fontSize: 15, color: '#111' }}>{member.user_id === session?.user.id ? 'You' : member.name}</span>
                  <span style={{ fontSize: 12, color: '#555', border: '1px solid #ddd', borderRadius: 20, padding: '2px 10px', backgroundColor: '#fff' }}>{member.role}</span>
                </div>
              </div>
              {member.user_id !== session?.user.id && (
                <ChevronDown size={18} color="#555" style={{ transform: expandedMembers[member.id] ? 'rotate(180deg)' : 'rotate(0deg)', transition: 'transform 0.2s' }} />
              )}
            </div>
            {expandedMembers[member.id] && member.user_id !== session?.user.id && (
              <div style={{ padding: '10px 16px 14px 72px', backgroundColor: '#fafafa', borderBottom: '1px solid #f0f0f0' }}>
                <button onClick={() => handleDeleteMember(member.id)} style={{ fontSize: 14, color: '#EF4444', background: 'none', border: 'none', cursor: 'pointer', padding: 0 }}>Remove member</button>
              </div>
            )}
          </div>
        ))}

        {/* Customer team */}
        <div style={{ padding: '24px 16px 8px' }}>
          <h2 style={{ fontSize: 17, fontWeight: 700, color: '#111', marginBottom: 12 }}>{customer.name} team members</h2>
        </div>

        {customerTeam.map(member => (
          <div key={member.id}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '12px 16px', borderBottom: '1px solid #f0f0f0', cursor: 'pointer' }}
              onClick={() => toggleMember(member.id)}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
                <div style={{ width: 42, height: 42, borderRadius: '50%', backgroundColor: '#e0e0e0', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <User size={22} color="#999" />
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <span style={{ fontSize: 15, color: '#111' }}>{member.name}</span>
                  <span style={{ fontSize: 12, color: '#555', border: '1px solid #ddd', borderRadius: 20, padding: '2px 10px', backgroundColor: '#fff' }}>{member.role}</span>
                </div>
              </div>
              <ChevronDown size={18} color="#555" style={{ transform: expandedMembers[member.id] ? 'rotate(180deg)' : 'rotate(0deg)', transition: 'transform 0.2s' }} />
            </div>
            {expandedMembers[member.id] && (
              <div style={{ padding: '10px 16px 14px 72px', backgroundColor: '#fafafa', borderBottom: '1px solid #f0f0f0' }}>
                <button onClick={() => handleDeleteMember(member.id)} style={{ fontSize: 14, color: '#EF4444', background: 'none', border: 'none', cursor: 'pointer', padding: 0 }}>Remove member</button>
              </div>
            )}
          </div>
        ))}

        <div style={{ height: 40 }} />
      </div>

      <AddTeamMemberPopup
        isOpen={isPopupOpen}
        onClose={() => setIsPopupOpen(false)}
        onAddMembers={async newMembers => {
          for (const m of newMembers) await handleAddTeamMember(m);
          setIsPopupOpen(false);
        }}
        existingMembers={[...customerTeam, ...supplierTeam]}
      />
    </div>
  );
}