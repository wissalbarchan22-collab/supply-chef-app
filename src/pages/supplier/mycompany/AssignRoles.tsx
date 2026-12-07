import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, Search, Trash2, User, Loader2 } from 'lucide-react';
import { supabase } from '@/lib/supabase/client';
import { useTranslation } from 'react-i18next';

interface TeamMember {
  id: string; name: string; role: string; email: string | null; status: string;
}
interface Toast { message: string; type: 'success' | 'error'; }

interface AssignRolesProps {
  embedded?: boolean;
  onBack?: () => void;
}

export default function AssignRoles({ embedded = false, onBack }: AssignRolesProps) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const handleBack = onBack ?? (() => navigate(-1));

  const roles = [
    { id: 'admin', name: t('assignRoles.roles.admin.name'), description: t('assignRoles.roles.admin.description') },
    { id: 'staff', name: t('assignRoles.roles.staff.name'), description: t('assignRoles.roles.staff.description') },
  ];

  const [members,     setMembers]     = useState<TeamMember[]>([]);
  const [loading,     setLoading]     = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [showSearch,  setShowSearch]  = useState(false);
  const [savingId,    setSavingId]    = useState<string | null>(null);
  const [deletingId,  setDeletingId]  = useState<string | null>(null);
  const [toast,       setToast]       = useState<Toast | null>(null);

  useEffect(() => { loadMembers(); }, []);

  useEffect(() => {
    if (toast) {
      const timer = setTimeout(() => setToast(null), toast.type === 'success' ? 3000 : 4000);
      return () => clearTimeout(timer);
    }
  }, [toast]);

  const loadMembers = async () => {
    setLoading(true);
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      setToast({ message: t('assignRoles.error.notAuthenticated'), type: 'error' });
      setLoading(false); return;
    }

    const { data: business } = await supabase.from('businesses').select('id').eq('user_id', user.id).single();
    if (!business) {
      setToast({ message: t('assignRoles.error.businessNotFound'), type: 'error' });
      setLoading(false); return;
    }

    const { data, error } = await supabase.from('team_members')
      .select('id, name, role, email, status, user_id')
      .eq('business_id', business.id).order('created_at', { ascending: true });

    if (error) {
      setToast({ message: error.message, type: 'error' });
    } else {
      setMembers(
        (data ?? []).filter(m => m.user_id !== user.id)
          .map(m => ({ id: m.id, name: m.name, role: m.role, email: m.email, status: m.status }))
      );
    }
    setLoading(false);
  };

  const handleRoleChange = async (memberId: string, newRole: string) => {
    setMembers(prev => prev.map(m => m.id === memberId ? { ...m, role: newRole } : m));
    setSavingId(memberId);
    const { error } = await supabase.from('team_members').update({ role: newRole }).eq('id', memberId);
    if (error) {
      setToast({ message: error.message, type: 'error' });
      loadMembers();
    } else {
      setToast({ message: t('assignRoles.toast.roleUpdated'), type: 'success' });
    }
    setSavingId(null);
  };

  const handleDelete = async (memberId: string) => {
    setDeletingId(memberId);
    const { error } = await supabase.from('team_members').delete().eq('id', memberId);
    if (error) {
      setToast({ message: error.message, type: 'error' });
    } else {
      setMembers(prev => prev.filter(m => m.id !== memberId));
      setToast({ message: t('assignRoles.toast.memberRemoved'), type: 'success' });
    }
    setDeletingId(null);
  };

  const filteredMembers = members.filter(m => m.name.toLowerCase().includes(searchQuery.toLowerCase()));

  return (
    <div className={embedded ? 'h-full overflow-y-auto' : 'min-h-screen bg-white'}>
      <div className="max-w-4xl mx-auto">

        {/* Header */}
        <div className="flex items-center justify-between gap-3 md:gap-6 px-4 md:px-8 py-4 md:py-6 border-b border-gray-200">
          <div className="flex items-center gap-3 md:gap-6">
            {!embedded && (
              <button onClick={handleBack} className="p-2 -ml-2">
                <ArrowLeft className="w-5 md:w-6 h-5 md:h-6 text-gray-900" />
              </button>
            )}
            <h1 className="text-xl md:text-2xl lg:text-3xl text-gray-900 font-normal">
              {t('assignRoles.title')}
            </h1>
          </div>
          <button className="p-2" onClick={() => setShowSearch(prev => !prev)}>
            <Search className="w-6 h-6 text-gray-700" />
          </button>
        </div>

        {showSearch && (
          <div className="px-4 md:px-8 pt-4">
            <div className="relative max-w-2xl mx-auto">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
              <input type="text" autoFocus placeholder={t('assignRoles.search.placeholder')}
                value={searchQuery} onChange={e => setSearchQuery(e.target.value)}
                className="w-full pl-10 pr-4 py-2.5 border border-gray-300 rounded-lg text-gray-900 text-sm focus:outline-none focus:ring-2 focus:ring-green-500" />
            </div>
          </div>
        )}

        <div className="px-4 md:px-8 py-6 md:py-8">
          <div className="max-w-2xl mx-auto space-y-8">

            {loading ? (
              [1, 2].map(i => (
                <div key={i} className="animate-pulse">
                  <div className="flex items-center justify-between mb-4">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-full bg-gray-200" />
                      <div className="h-4 bg-gray-200 rounded w-32" />
                    </div>
                    <div className="w-5 h-5 bg-gray-200 rounded" />
                  </div>
                  <div className="space-y-3">
                    <div className="h-20 bg-gray-100 rounded-lg" />
                    <div className="h-20 bg-gray-100 rounded-lg" />
                  </div>
                </div>
              ))
            ) : filteredMembers.length === 0 ? (
              <p className="text-gray-400 text-sm text-center py-8">
                {searchQuery ? t('assignRoles.empty.noMatch') : t('assignRoles.empty.noMembers')}
              </p>
            ) : (
              filteredMembers.map(member => (
                <div key={member.id}>
                  <div className="flex items-center justify-between mb-4">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-full bg-gray-200 flex items-center justify-center">
                        <User className="w-6 h-6 text-gray-500" />
                      </div>
                      <div>
                        <span className="font-medium text-gray-900 block">
                          {member.name}
                          {savingId === member.id && <Loader2 className="inline w-3 h-3 ml-2 animate-spin text-green-600" />}
                        </span>
                        {member.email && <span className="text-xs text-gray-400">{member.email}</span>}
                      </div>
                    </div>
                    <button onClick={() => handleDelete(member.id)} disabled={deletingId === member.id}
                      className="p-1 hover:bg-red-50 rounded-lg transition-colors disabled:opacity-50">
                      {deletingId === member.id
                        ? <Loader2 className="w-5 h-5 text-red-600 animate-spin" />
                        : <Trash2 className="w-5 h-5 text-red-600" />}
                    </button>
                  </div>

                  <div className="space-y-3">
                    {roles.map(role => (
                      <button key={role.id} onClick={() => handleRoleChange(member.id, role.id)} disabled={savingId === member.id}
                        className={`w-full text-left p-4 rounded-lg border-2 flex items-center justify-between transition-all disabled:opacity-60 ${
                          member.role === role.id ? 'border-green-600 bg-green-50' : 'border-gray-200 bg-white hover:border-gray-300'
                        }`}>
                        <div>
                          <h3 className="font-semibold text-gray-900">{role.name}</h3>
                          <p className="text-sm text-gray-600">{role.description}</p>
                        </div>
                        <div className={`w-6 h-6 rounded-full border-2 flex items-center justify-center flex-shrink-0 ml-3 ${
                          member.role === role.id ? 'border-green-600 bg-green-600' : 'border-gray-400'
                        }`}>
                          {member.role === role.id && <div className="w-3 h-3 rounded-full bg-white" />}
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {toast && (
        <div className={`fixed bottom-4 left-1/2 -translate-x-1/2 rounded-full px-6 py-3 shadow-lg z-50 text-white text-sm font-medium ${toast.type === 'success' ? 'bg-green-600' : 'bg-red-600'}`}>
          {toast.message}
        </div>
      )}
    </div>
  );
}