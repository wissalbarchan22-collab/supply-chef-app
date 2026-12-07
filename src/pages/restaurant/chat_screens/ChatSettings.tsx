import { useState } from 'react';
import { ArrowLeft, ChevronRight } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';

interface TeamMember {
  id: string;
  name: string;
  role: string;
  avatar?: string;
}

export default function ChatSettings() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [supplierName, setSupplierName] = useState('Farm Fresh');
  const [accountNumber, setAccountNumber] = useState('12345');

  const restaurantTeam: TeamMember[] = [
    { id: '1', name: 'You', role: 'yourRole' },
    { id: '2', name: 'Mikel Smith', role: 'staff' }
  ];

  const supplierTeam: TeamMember[] = [
    { id: '3', name: 'Adam Richard', role: 'salesRep' }
  ];

  return (
    <div className="min-h-screen bg-white">
      <header className="sticky top-0 z-10 bg-white px-4 py-3 flex items-center gap-4 border-b border-[#E5E7EB]">
        <button onClick={() => navigate(-1)} className="text-[#111827]">
          <ArrowLeft className="w-6 h-6" />
        </button>
        <h1 className="text-[20px] leading-[28px] font-medium text-[#111827]">{t('chatSettings.title')}</h1>
      </header>

      <div className="p-4">
        {/* Supplier Profile Section */}
        <div className="bg-[#F7F7F7] rounded-xl p-4 mb-8">
          <button 
            className="flex items-center gap-3 w-full"
            onClick={() => {}}
          >
            <img
              src="https://images.unsplash.com/photo-1495147466023-ac5c588e2e94?w=100&h=100&fit=crop&crop=faces&auto=format&q=80"
              alt={supplierName}
              className="w-12 h-12 rounded-full object-cover"
            />
            <div className="flex-1 text-left">
              <h2 className="text-[17px] leading-5 text-[#111827]">{supplierName}</h2>
              <p className="text-[14px] leading-5 text-[#6B7280]">{t('chatSettings.viewSupplierProfile')}</p>
            </div>
            <ChevronRight className="w-5 h-5 text-[#6B7280]" />
          </button>
        </div>

        {/* Input Fields */}
        <div className="space-y-6 mb-8">
          <div>
            <label className="block text-[14px] leading-5 font-semibold text-[#111827] mb-2">
              {t('chatSettings.supplierDisplayName')}
            </label>
            <div className="relative">
              <input
                type="text"
                value={supplierName}
                onChange={(e) => setSupplierName(e.target.value)}
                className="w-full px-4 py-3 rounded-lg border border-[#C4C4C4] focus:ring-2 focus:ring-green-500 focus:border-transparent text-[17px] leading-5"
              />
            </div>
          </div>

          <div>
            <label className="block text-[14px] leading-5 font-semibold text-[#111827] mb-2">
              {t('chatSettings.customerAccountNumber')}
            </label>
            <div className="relative">
              <input
                type="text"
                value={accountNumber}
                onChange={(e) => setAccountNumber(e.target.value)}
                className="w-full px-4 py-3 rounded-lg border border-[#C4C4C4] focus:ring-2 focus:ring-green-500 focus:border-transparent text-[17px] leading-5"
              />
            </div>
          </div>
        </div>

        {/* Restaurant Team Members */}
        <div className="mb-8">
          <h3 className="text-[20px] leading-[28px] font-medium text-[#111827] mb-4">
            {t('chatSettings.restaurantTeam', { teamName: 'Food & Drink' })}
          </h3>
          
          <button
            onClick={() => navigate('/restaurant/chat_screens/add-team-member')}
            className="flex items-center gap-3 w-full p-4 rounded-xl bg-[#F0FDF4] text-[#22C55E] mb-4"
          >
            <div className="w-12 h-12 rounded-full bg-[#DCFCE7] flex items-center justify-center">
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                <path d="M12 5V19M5 12H19" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
              </svg>
            </div>
            <span className="text-[17px] leading-5">{t('chatSettings.addTeamMember')}</span>
          </button>

          {restaurantTeam.map((member, index) => (
            <div
              key={member.id}
              className={`flex items-center justify-between w-full p-4 ${
                index !== restaurantTeam.length - 1 ? 'border-b border-[#EBEDEC]' : ''
              }`}
              style={{ borderBottomWidth: '0.5px' }}
            >
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-full bg-gray-200" />
                <div className="text-left">
                  <div className="flex items-center gap-2">
                    <h4 className="text-[17px] leading-5 text-[#111827]">{member.name}</h4>
                    {member.role !== 'yourRole' && (
                      <span className="px-2 py-1 bg-[#EAEAEA] text-[#6B7280] text-[12px] leading-4 rounded">
                        {t(`chatSettings.roles.${member.role}`)}
                      </span>
                    )}
                  </div>
                </div>
              </div>
              {member.role !== 'yourRole' && <ChevronRight className="w-5 h-5 text-[#6B7280]" />}
            </div>
          ))}
        </div>

        {/* Supplier Team Members */}
        <div>
          <h3 className="text-[20px] leading-[28px] font-medium text-[#111827] mb-4">
            {t('chatSettings.supplierTeam', { supplierName: 'Farm Fresh' })}
          </h3>
          
          {supplierTeam.map((member, index) => (
            <div
              key={member.id}
              className={`flex items-center justify-between w-full p-4 ${
                index !== supplierTeam.length - 1 ? 'border-b border-[#EBEDEC]' : ''
              }`}
              style={{ borderBottomWidth: '0.5px' }}
            >
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-full bg-gray-200" />
                <div className="text-left">
                  <div className="flex items-center gap-2">
                    <h4 className="text-[17px] leading-5 text-[#111827]">{member.name}</h4>
                    <span className="px-2 py-1 bg-[#EAEAEA] text-[#6B7280] text-[12px] leading-4 rounded">
                      {t(`chatSettings.roles.${member.role}`)}
                    </span>
                  </div>
                </div>
              </div>
              <ChevronRight className="w-5 h-5 text-[#6B7280]" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
