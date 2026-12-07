import { useState } from 'react';
import { ArrowLeft } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import FormLabel from '../../../components/ui/FormLabel';

interface TeamMemberFormData {
  name: string;
  countryCode: string;
  phone: string;
}

const countryCodes = [
  { code: '+212', nameKey: 'countries.morocco' },
  { code: '+1', nameKey: 'countries.usa' },
  { code: '+44', nameKey: 'countries.uk' },
  { code: '+33', nameKey: 'countries.france' },
  { code: '+966', nameKey: 'countries.saudiArabia' },
  { code: '+971', nameKey: 'countries.uae' }
];

export default function AddTeamMember() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [formData, setFormData] = useState<TeamMemberFormData>({
    name: '',
    countryCode: '+212',
    phone: ''
  });

  const handleSubmit = () => {
    // Here you would implement the logic to add the team member
    console.log('Adding team member:', formData);
    navigate('/restaurant/chat_screens/chat-settings');
  };

  return (
    <div className="min-h-screen bg-white">
      <header className="sticky top-0 z-10 bg-white px-4 py-3 flex items-center justify-between border-b border-[#E5E7EB]">
        <div className="flex items-center gap-4">
          <button onClick={() => navigate(-1)} className="text-[#111827]">
            <ArrowLeft className="w-6 h-6" />
          </button>
          <h1 className="text-[20px] leading-[28px] font-medium text-[#111827]">{t('addTeamMember.title')}</h1>
        </div>
      </header>

      <div className="p-4 space-y-6">
        <div>
          <FormLabel>{t('addTeamMember.form.contactNameLabel')}</FormLabel>
          <input
            type="text"
            placeholder={t('addTeamMember.form.contactNamePlaceholder')}
            value={formData.name}
            onChange={(e) => setFormData({ ...formData, name: e.target.value })}
            className="w-full px-4 py-3 rounded-lg border border-gray-300 focus:ring-2 focus:ring-green-500 focus:border-transparent"
          />
        </div>

        <div className="flex gap-4">
          <div className="w-32">
            <FormLabel>{t('addTeamMember.form.countryCodeLabel')}</FormLabel>
            <select
              value={formData.countryCode}
              onChange={(e) => setFormData({ ...formData, countryCode: e.target.value })}
              className="w-full px-4 py-3 rounded-lg border border-gray-300 focus:ring-2 focus:ring-green-500 focus:border-transparent"
            >
              {countryCodes.map(country => (
                <option key={country.code} value={country.code}>
                  {t(country.nameKey)} ({country.code})
                </option>
              ))}
            </select>
          </div>

          <div className="flex-1">
            <FormLabel>{t('addTeamMember.form.phoneLabel')}</FormLabel>
            <input
              type="tel"
              placeholder={t('addTeamMember.form.phonePlaceholder')}
              value={formData.phone}
              onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
              className="w-full px-4 py-3 rounded-lg border border-gray-300 focus:ring-2 focus:ring-green-500 focus:border-transparent"
            />
          </div>
        </div>

        <button
          onClick={() => {}}
          className="w-full py-4 rounded-xl border border-green-600 text-green-700 font-medium flex items-center justify-center gap-2"
        >
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
            <path d="M17 21V19C17 17.9391 16.5786 16.9217 15.8284 16.1716C15.0783 15.4214 14.0609 15 13 15H5C3.93913 15 2.92172 15.4214 2.17157 16.1716C1.42143 16.9217 1 17.9391 1 19V21M23 21V19C22.9993 18.1137 22.7044 17.2528 22.1614 16.5523C21.6184 15.8519 20.8581 15.3516 20 15.13M16 3.13C16.8604 3.3503 17.623 3.8507 18.1676 4.55231C18.7122 5.25392 19.0078 6.11683 19.0078 7.005C19.0078 7.89317 18.7122 8.75608 18.1676 9.45769C17.623 10.1593 16.8604 10.6597 16 10.88M13 7C13 9.20914 11.2091 11 9 11C6.79086 11 5 9.20914 5 7C5 4.79086 6.79086 3 9 3C11.2091 3 13 4.79086 13 7Z" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
          </svg>
          {t('addTeamMember.buttons.addFromContacts')}
        </button>
      </div>

      <div className="fixed bottom-0 left-0 right-0 p-4 bg-white border-t border-[#E5E7EB]">
        <button
          onClick={handleSubmit}
          className="w-full bg-green-600 text-white py-4 rounded-xl font-medium"
          disabled={!formData.name || !formData.phone}
        >
          {t('addTeamMember.buttons.add')}
        </button>
      </div>
    </div>
  );
}
