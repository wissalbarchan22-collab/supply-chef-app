import { useState } from 'react';
import { ArrowLeft, Users } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useBusiness } from '../../../lib/context/BusinessContext';
import { TeamService } from '../../../lib/services/team';
import TeamMemberSuccess from '../../../components/TeamMemberSuccess';

interface TeamMemberFormData {
  name: string;
  countryCode: string;
  phone: string;
}

interface AddTeamMemberProps {
  /** Render inside a parent panel (no full-screen layout, no viewport-fixed footer). */
  embedded?: boolean;
  /** Called when the user cancels / closes. */
  onClose?: () => void;
  /** Called after the member has been saved and the success screen is dismissed. */
  onSaved?: () => void;
}

export default function AddTeamMember({ embedded = false, onClose, onSaved }: AddTeamMemberProps) {
  const navigate = useNavigate();
  const { t } = useTranslation();
  const { activeBusiness } = useBusiness();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showSuccess, setShowSuccess] = useState(false);
  const [inviteCode, setInviteCode] = useState('');
  const [formData, setFormData] = useState<TeamMemberFormData>({
    name: '',
    countryCode: '+212',
    phone: '',
  });

  const handleClose = () => {
    if (embedded && onClose) {
      onClose();
    } else {
      navigate('/restaurant/my_business_screens/business-preferences');
    }
  };

  const generateInviteCode = () => Math.random().toString(36).substring(2, 8).toUpperCase();

  const sendInvitation = async (phone: string, code: string) => {
    try {
      const message = encodeURIComponent(t('addTeamMember.invitationMessage', { code }));
      window.open(`https://wa.me/${phone}?text=${message}`, '_blank');
    } catch (error) {
      console.error('Error sending invitation:', error);
    }
  };

  const handleSubmit = async () => {
    if (!formData.name || !formData.phone || !activeBusiness) return;

    try {
      setLoading(true);
      setError(null);

      const code = generateInviteCode();
      setInviteCode(code);

      await TeamService.addTeamMember({
        business_id: activeBusiness.id,
        name: formData.name,
        phone: `${formData.countryCode}${formData.phone}`,
        invite_code: code,
        role: 'admin',
        email: null,
      });

      sendInvitation(`${formData.countryCode}${formData.phone}`, code);
      setShowSuccess(true);
    } catch (err) {
      console.error('Error adding team member:', err);
      setError(err instanceof Error ? err.message : t('addTeamMember.errors.addFailed'));
      setLoading(false);
    }
  };

  const handleSuccessComplete = () => {
    if (embedded && onSaved) {
      onSaved();
    } else {
      navigate('/restaurant/my_business_screens/business-preferences', { replace: true });
    }
  };

  const rootClass = embedded
    ? 'flex flex-col h-full bg-white overflow-hidden'
    : 'min-h-screen bg-white flex flex-col';

  const footerClass = embedded
    ? 'shrink-0 p-4 bg-white border-t border-[#E5E7EB]'
    : 'fixed bottom-0 left-0 right-0 p-4 bg-white border-t border-[#E5E7EB]';

  return (
    <>
      <div className={rootClass}>
        {/* Header */}
        <header className="shrink-0 sticky top-0 z-10 bg-white px-4 py-3 flex items-center justify-between border-b border-[#E5E7EB]">
          <div className="flex items-center gap-4">
            <button onClick={handleClose} className="text-[#111827]">
              <ArrowLeft className="w-6 h-6" />
            </button>
            <h1 className="text-[20px] leading-[28px] font-medium text-[#111827]">
              {t('addTeamMember.title')}
            </h1>
          </div>
        </header>

        {/* Scrollable body */}
        <div className={`flex-1 overflow-y-auto p-4 space-y-6 ${embedded ? '' : 'pb-24'}`}>
          {error && (
            <div className="bg-red-50 text-red-600 p-4 rounded-lg">{error}</div>
          )}

          <div>
            <label className="block text-sm font-medium text-[#111827] mb-2">
              {t('addTeamMember.contactNameLabel')}
            </label>
            <input
              type="text"
              placeholder={t('addTeamMember.contactNamePlaceholder')}
              value={formData.name}
              onChange={(e) => setFormData({ ...formData, name: e.target.value })}
              className="w-full h-14 px-4 rounded-lg border border-[#D7DBD7] focus:ring-2 focus:ring-green-500 focus:border-transparent"
            />
          </div>

          <div className="flex gap-4">
            <div className="w-32">
              <label className="block text-sm font-medium text-[#111827] mb-2">
                {t('addTeamMember.countryLabel')}
              </label>
              <select
                value={formData.countryCode}
                onChange={(e) => setFormData({ ...formData, countryCode: e.target.value })}
                className="w-full h-14 px-4 rounded-lg border border-[#D7DBD7] focus:ring-2 focus:ring-green-500 focus:border-transparent"
              >
                <option value="+212">+212</option>
                <option value="+1">+1</option>
                <option value="+44">+44</option>
                <option value="+33">+33</option>
                <option value="+49">+49</option>
              </select>
            </div>

            <div className="flex-1">
              <label className="block text-sm font-medium text-[#111827] mb-2">
                {t('addTeamMember.phoneLabel')}
              </label>
              <input
                type="tel"
                placeholder={t('addTeamMember.phonePlaceholder')}
                value={formData.phone}
                onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                className="w-full h-14 px-4 rounded-lg border border-[#D7DBD7] focus:ring-2 focus:ring-green-500 focus:border-transparent"
              />
            </div>
          </div>

          <button
            onClick={() => {}}
            className="w-full h-14 flex items-center justify-center gap-2 rounded-xl border border-[#22C55E] text-[#22C55E]"
          >
            <Users className="w-5 h-5" />
            {t('addTeamMember.addFromContactsButton')}
          </button>
        </div>

        {/* Footer — panel-scoped when embedded, fixed when standalone */}
        <div className={footerClass}>
          <button
            onClick={handleSubmit}
            disabled={loading || !formData.name || !formData.phone}
            className="w-full h-11 bg-[#22C55E] text-white rounded-xl font-medium disabled:bg-gray-300 disabled:cursor-not-allowed flex items-center justify-center"
          >
            {loading ? (
              <div className="w-6 h-6 border-2 border-white border-t-transparent rounded-full animate-spin" />
            ) : (
              t('addTeamMember.addButton')
            )}
          </button>
        </div>
      </div>

      {showSuccess && (
        <TeamMemberSuccess
          name={formData.name}
          inviteCode={inviteCode}
          onComplete={handleSuccessComplete}
        />
      )}
    </>
  );
}