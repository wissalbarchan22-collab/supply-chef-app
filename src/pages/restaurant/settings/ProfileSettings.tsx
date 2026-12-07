import { useState, useEffect } from 'react';
import { ArrowLeft, Camera } from 'lucide-react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useGetUser } from '../../../hooks/useGetUser';
import { supabase } from '../../../lib/supabase';
import { useSupabaseAuth } from '../../../hooks/useSupabaseAuth';

interface ProfileFormData {
  name: string;
  email: string;
  phone: string;
  avatar_url?: string;
}

export default function ProfileSettings() {
  const navigate = useNavigate();
  const location = useLocation();
  const { userData, loading, refetch } = useGetUser();
  const { user } = useSupabaseAuth();
  const [formData, setFormData] = useState<ProfileFormData>({
    name: '',
    email: '',
    phone: '',
    avatar_url: ''
  });
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    console.log("ProfileSettings: userData changed", userData);
    console.log("ProfileSettings: loading changed", loading);
    if (userData) {
      setFormData({
        name: userData.name || '',
        email: userData.email || '',
        phone: userData.phone || '',
        avatar_url: userData.avatar_url || ''
      });
    }
  }, [userData, loading]);

  const handleSave = async () => {
    if (!user) return;
  
    setIsSaving(true);
    const { error } = await supabase
      .from('users')
      .update({
        name: formData.name,
        email: formData.email,
        phone: formData.phone
      })
      .eq('id', user.id);
  
    if (error) {
      console.error('Error updating user data:', error);
    } else {
      refetch();
    }
    setIsSaving(false);
  };

  const handleBack = () => {
    navigate(location.state?.returnTo || '/settings');
  };
  return (
    <div className="min-h-screen bg-white">
      <header className="sticky top-0 z-10 bg-white px-4 py-3 flex items-center gap-4 border-b border-[#E5E7EB]">
        <button onClick={handleBack} className="text-[#181B18]">
          <ArrowLeft className="w-6 h-6" />
        </button>
        <h1 className="text-[20px] leading-[28px] font-medium text-[#181B18]">Account details</h1>
      </header>

      <div className="p-4 space-y-6">
        <div className="flex flex-col items-center">
          <div className="relative mb-2">
            <div className="w-[120px] h-[120px] rounded-full bg-gray-200 flex items-center justify-center">
              {formData.avatar_url ? (
                <img 
                  src={formData.avatar_url} 
                  alt="Profile" 
                  className="w-full h-full rounded-full object-cover"
                />
              ) : (
                <span className="text-gray-500 text-4xl">{formData.name ? formData.name[0] : ''}</span>
              )}
            </div>
            <button className="absolute bottom-0 right-0 w-8 h-8 bg-[#22C55E] rounded-full flex items-center justify-center">
              <Camera className="w-5 h-5 text-white" />
            </button>
          </div>
        </div>

        <div>
          <label className="block text-[14px] leading-[17.5px] font-medium text-[#111827] mb-2">
            Name
          </label>
          <input
            type="text"
            value={formData.name}
            onChange={(e) => setFormData({ ...formData, name: e.target.value })}
            className="w-full h-14 px-4 rounded-lg border border-[#D7DBD7] focus:ring-2 focus:ring-green-500 focus:border-transparent"
          />
        </div>

        <div>
          <label className="block text-[14px] leading-[17.5px] font-medium text-[#111827] mb-2">
            Email address
          </label>
          <input
            type="email"
            value={formData.email}
            onChange={(e) => setFormData({ ...formData, email: e.target.value })}
            className="w-full h-14 px-4 rounded-lg border border-[#D7DBD7] focus:ring-2 focus:ring-green-500 focus:border-transparent"
          />
        </div>

        <div>
          <label className="block text-[14px] leading-[17.5px] font-medium text-[#111827] mb-2">
            Phone number
          </label>
          <input
            type="tel"
            value={formData.phone}
            onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
            className="flex-1 h-14 px-4 rounded-lg border border-[#D7DBD7] w-full focus:ring-2 focus:ring-green-500 focus:border-transparent"
          />
        </div>

        <div className="bg-[#FFFBEB] p-4 rounded-lg flex items-start gap-2">
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
            <path d="M12 8V13M12 16V16.01M21 12C21 16.9706 16.9706 21 12 21C7.02944 21 3 16.9706 3 12C3 7.02944 7.02944 3 12 3C16.9706 3 21 7.02944 21 12Z" stroke="#854D0E" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
          </svg>
          <p className="text-[14px] leading-5 text-[#854D0E]">
            Any change in your phone number will need to contact support team.
          </p>
        </div>

        <button
          onClick={handleSave}
          disabled={isSaving}
          className="w-full h-[52px] bg-[#22C55E] text-white rounded-[14px] font-medium"
        >
          {isSaving ? 'Saving...' : 'Save'}
        </button>
      </div>
    </div>
  );
}
