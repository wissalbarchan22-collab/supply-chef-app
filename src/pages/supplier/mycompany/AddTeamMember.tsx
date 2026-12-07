import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, UserPlus, Loader2 } from 'lucide-react';
import { supabase } from '@/lib/supabase/client';
import { useTranslation } from 'react-i18next';

interface FormState {
  contactName: string; countryCode: string; phoneNumber: string;
}
interface FormErrors { contactName?: string; phoneNumber?: string; }
interface Toast { message: string; type: 'success' | 'error'; }

const countryCodes = [
  { id: 'us',  code: '+1',   flag: '🇺🇸', label: '+1 US' },
  { id: 'ca',  code: '+1',   flag: '🇨🇦', label: '+1 Canada' },
  { id: 'dk',  code: '+45',  flag: '🇩🇰', label: '+45 Denmark' },
  { id: 'ee',  code: '+372', flag: '🇪🇪', label: '+372 Estonia' },
  { id: 'fi',  code: '+358', flag: '🇫🇮', label: '+358 Finland' },
  { id: 'fr',  code: '+33',  flag: '🇫🇷', label: '+33 France' },
  { id: 'de',  code: '+49',  flag: '🇩🇪', label: '+49 Germany' },
  { id: 'gr',  code: '+30',  flag: '🇬🇷', label: '+30 Greece' },
  { id: 'hu',  code: '+36',  flag: '🇭🇺', label: '+36 Hungary' },
  { id: 'is',  code: '+354', flag: '🇮🇸', label: '+354 Iceland' },
  { id: 'ie',  code: '+353', flag: '🇮🇪', label: '+353 Ireland' },
  { id: 'it',  code: '+39',  flag: '🇮🇹', label: '+39 Italy' },
  { id: 'lu',  code: '+352', flag: '🇱🇺', label: '+352 Luxembourg' },
  { id: 'mt',  code: '+356', flag: '🇲🇹', label: '+356 Malta' },
  { id: 'mc',  code: '+377', flag: '🇲🇨', label: '+377 Monaco' },
  { id: 'nl',  code: '+31',  flag: '🇳🇱', label: '+31 Netherlands' },
  { id: 'no',  code: '+47',  flag: '🇳🇴', label: '+47 Norway' },
  { id: 'pt',  code: '+351', flag: '🇵🇹', label: '+351 Portugal' },
  { id: 'ru',  code: '+7',   flag: '🇷🇺', label: '+7 Russia' },
  { id: 'es',  code: '+34',  flag: '🇪🇸', label: '+34 Spain' },
  { id: 'se',  code: '+46',  flag: '🇸🇪', label: '+46 Sweden' },
  { id: 'ch',  code: '+41',  flag: '🇨🇭', label: '+41 Switzerland' },
  { id: 'ua',  code: '+380', flag: '🇺🇦', label: '+380 Ukraine' },
  { id: 'gb',  code: '+44',  flag: '🇬🇧', label: '+44 United Kingdom' },
  { id: 'va',  code: '+379', flag: '🇻🇦', label: '+379 Vatican' },
  { id: 'ma',  code: '+212', flag: '🇲🇦', label: '+212 Morocco' },
  { id: 'dz',  code: '+213', flag: '🇩🇿', label: '+213 Algeria' },
  { id: 'tn',  code: '+216', flag: '🇹🇳', label: '+216 Tunisia' },
  { id: 'eg',  code: '+20',  flag: '🇪🇬', label: '+20 Egypt' },
  { id: 'ae',  code: '+971', flag: '🇦🇪', label: '+971 UAE' },
  { id: 'sa',  code: '+966', flag: '🇸🇦', label: '+966 Saudi Arabia' },
  { id: 'jo',  code: '+962', flag: '🇯🇴', label: '+962 Jordan' },
  { id: 'in',  code: '+91',  flag: '🇮🇳', label: '+91 India' },
];

interface AddTeamMemberProps {
  embedded?: boolean;
  onBack?: () => void;
  onSuccess?: () => void;
}

export default function AddTeamMember({ embedded = false, onBack, onSuccess }: AddTeamMemberProps) {
  const { t } = useTranslation();
  const navigate = useNavigate();

  const [form,   setForm]   = useState<FormState>({ contactName: '', countryCode: '+1', phoneNumber: '' });
  const [errors, setErrors] = useState<FormErrors>({});
  const [saving, setSaving] = useState(false);
  const [toast,  setToast]  = useState<Toast | null>(null);

  const handleBack = onBack ?? (() => navigate(-1));

  const showToast = (message: string, type: 'success' | 'error') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), type === 'success' ? 3000 : 4000);
  };

  const validate = (): boolean => {
    const newErrors: FormErrors = {};
    if (!form.contactName.trim())
      newErrors.contactName = t('addTeamMember.error.nameRequired');
    if (!form.phoneNumber.trim())
      newErrors.phoneNumber = t('addTeamMember.error.phoneRequired');
    else if (!/^\d{6,15}$/.test(form.phoneNumber.replace(/\s/g, '')))
      newErrors.phoneNumber = t('addTeamMember.error.phoneInvalid');
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleAdd = async () => {
    if (!validate()) return;
    setSaving(true);

    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      showToast(t('addTeamMember.error.notAuthenticated'), 'error');
      setSaving(false); return;
    }

    const { data: business } = await supabase.from('businesses').select('id').eq('user_id', user.id).single();
    if (!business) {
      showToast(t('addTeamMember.error.businessNotFound'), 'error');
      setSaving(false); return;
    }

    const fullPhone = `${form.countryCode}${form.phoneNumber.replace(/\s/g, '')}`;

    const { data: existing } = await supabase.from('team_members').select('id')
      .eq('business_id', business.id).eq('phone', fullPhone).single();

    if (existing) {
      showToast(t('addTeamMember.error.duplicate'), 'error');
      setSaving(false); return;
    }

    const { error } = await supabase.from('team_members').insert({
      business_id: business.id, name: form.contactName.trim(),
      phone: fullPhone, role: 'staff', status: 'pending',
    });

    if (error) {
      showToast(error.message, 'error');
    } else {
      showToast(t('addTeamMember.toast.success'), 'success');
      setForm({ contactName: '', countryCode: '+1', phoneNumber: '' });
      setTimeout(() => {
        if (onSuccess) onSuccess();
        else if (embedded) handleBack();
        else navigate(-1);
      }, 1500);
    }

    setSaving(false);
  };

  return (
    <div className={embedded ? 'h-full overflow-y-auto' : 'min-h-screen bg-white'}>

      {/* Header — back arrow always visible (mobile uses router back, embedded uses closePanel) */}
      <div className="flex items-center gap-3 px-4 md:px-8 py-4 md:py-5 border-b border-gray-200">
        <button
          onClick={handleBack}
          className="p-2 -ml-2 rounded-full hover:bg-gray-100 active:bg-gray-200 transition-colors"
        >
          <ArrowLeft className="w-5 md:w-6 h-5 md:h-6 text-gray-900" />
        </button>
        <h1 className="text-xl md:text-2xl text-gray-900 font-normal">
          {t('addTeamMember.title')}
        </h1>
      </div>

      <div className="px-4 md:px-8 py-6 md:py-8">
        <div className="max-w-md mx-auto">

          <div className="mb-4">
            <label htmlFor="contactName" className="block text-sm font-medium text-gray-700">
              {t('addTeamMember.form.contactName')}
            </label>
            <input
              type="text"
              id="contactName"
              value={form.contactName}
              onChange={(e) => {
                setForm(prev => ({ ...prev, contactName: e.target.value }));
                if (errors.contactName) setErrors(prev => ({ ...prev, contactName: undefined }));
              }}
              placeholder={t('addTeamMember.form.contactNamePlaceholder')}
              className={`mt-1 block w-full border rounded-md shadow-sm focus:ring-green-500 focus:border-green-500 h-14 px-3 text-gray-900 ${errors.contactName ? 'border-red-500' : 'border-gray-300'}`}
            />
            {errors.contactName && <p className="text-red-500 text-xs mt-1">{errors.contactName}</p>}
          </div>

          <div className="flex gap-4 mb-4">
            <div className="w-1/3">
              <label htmlFor="countryCode" className="block text-sm font-medium text-gray-700">
                {t('addTeamMember.form.country')}
              </label>
              <select
                id="countryCode"
                value={form.countryCode}
                onChange={(e) => setForm(prev => ({ ...prev, countryCode: e.target.value }))}
                className="mt-1 block w-full border border-gray-300 rounded-md shadow-sm focus:ring-green-500 focus:border-green-500 h-14 px-2 text-gray-900 bg-white"
              >
                {countryCodes.map((c) => (
                  <option key={c.id} value={c.code}>{c.flag} {c.label}</option>
                ))}
              </select>
            </div>
            <div className="w-2/3">
              <label htmlFor="phoneNumber" className="block text-sm font-medium text-gray-700">
                {t('addTeamMember.form.phoneNumber')}
              </label>
              <input
                type="tel"
                id="phoneNumber"
                value={form.phoneNumber}
                onChange={(e) => {
                  setForm(prev => ({ ...prev, phoneNumber: e.target.value }));
                  if (errors.phoneNumber) setErrors(prev => ({ ...prev, phoneNumber: undefined }));
                }}
                placeholder={t('addTeamMember.form.phoneNumberPlaceholder')}
                className={`mt-1 block w-full border rounded-md shadow-sm focus:ring-green-500 focus:border-green-500 h-14 px-3 text-gray-900 ${errors.phoneNumber ? 'border-red-500' : 'border-gray-300'}`}
              />
              {errors.phoneNumber && <p className="text-red-500 text-xs mt-1">{errors.phoneNumber}</p>}
            </div>
          </div>

          <button className="w-full flex items-center justify-center gap-2 py-3 px-4 border border-gray-300 rounded-md shadow-sm text-sm font-medium text-gray-700 bg-white hover:bg-gray-50 mb-4 transition-colors">
            <UserPlus className="w-5 h-5" />
            {t('addTeamMember.form.addFromContacts')}
          </button>

          <button
            onClick={handleAdd}
            disabled={saving}
            className="w-full bg-green-600 text-white py-3 rounded-md font-semibold hover:bg-green-700 transition-colors disabled:bg-gray-300 disabled:text-gray-400 disabled:cursor-not-allowed flex items-center justify-center gap-2"
          >
            {saving ? (
              <><Loader2 className="w-5 h-5 animate-spin" />{t('addTeamMember.adding')}</>
            ) : (
              t('addTeamMember.add')
            )}
          </button>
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