import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '../../lib/supabase';
import { useTranslation } from 'react-i18next';
import { Input } from '../../components/ui/Input';
import { Button } from '../../components/ui/Button';

function LoginPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setInfo(null);

    const { data, error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });

    if (error) {
      setError(error.message);
      setLoading(false);
      return;
    }

    if (data.user) {
      if (!data.user.email_confirmed_at) {
        setInfo(t('login.verifyEmailInfo'));
        await supabase.auth.signOut();
      } else {
        try {
          const { data: teamMember, error: tmError } = await supabase
            .from('team_members')
            .select('business_id')
            .eq('user_id', data.user.id)
            .single();

          if (tmError) throw new Error(t('login.failedToRetrieveRole'));
          if (!teamMember) throw new Error(t('login.failedToRetrieveRole'));

          const { data: business, error: bizError } = await supabase
            .from('businesses')
            .select('type')
            .eq('id', teamMember.business_id)
            .single();

          if (bizError) throw new Error(t('login.failedToRetrieveRole'));
          if (!business) throw new Error(t('login.failedToRetrieveRole'));

          if (business.type && business.type.startsWith('supplier')) {
            navigate('/supplier/home');
          } else {
            navigate('/restaurant/home_screens/HomeScreen');
          }
        } catch (err) {
          const errorMessage = err instanceof Error ? err.message : t('login.failedToRetrieveRole');
          setError(errorMessage);
          await supabase.auth.signOut();
        }
      }
    }
    setLoading(false);
  };

  const handleSignupLinkClick = () => {
    navigate('/account-setup');
  };

  return (
    <div className="flex h-screen">
      <div className="hidden md:flex flex-col items-center justify-center w-1/2 bg-[#2A1E5C] relative p-8">
        <div
          className="absolute top-8 left-8 text-white text-4xl font-bold rotate-[-8deg]"
          style={{ fontFamily: 'Impact, sans-serif', letterSpacing: '-1px' }}
        >
          SupplyChef
        </div>
      </div>

      <div className="flex flex-col items-center justify-center w-full md:w-1/2 bg-[#F7F4ED] p-6 relative overflow-auto">
        <div className="w-full max-w-sm">
          <h2
            className="text-4xl font-bold mb-8 leading-tight"
            style={{ fontFamily: 'Impact, sans-serif', letterSpacing: '-1px' }}
          >
            {t('login.title')}
          </h2>

          {error && <div className="mb-4 p-3 bg-red-100 text-red-700 rounded">{error}</div>}
          {info && <div className="mb-4 p-3 bg-blue-100 text-blue-700 rounded">{info}</div>}

          <form onSubmit={handleLogin}>
            <div className="mb-6">
              <label htmlFor="email" className="block text-gray-700 text-sm font-bold mb-2">
                {t('login.emailLabel')}
              </label>
              <Input
                id="email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder={t('login.emailPlaceholder')}
                className="w-full h-10 px-3 text-gray-700 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500"
                required
              />
            </div>

            <div className="mb-6">
              <label htmlFor="password" className="block text-gray-700 text-sm font-bold mb-2">
                {t('login.passwordLabel')}
              </label>
              <Input
                id="password"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={t('login.passwordPlaceholder')}
                className="w-full h-10 px-3 text-gray-700 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500"
                required
              />
            </div>

            <Button
              type="submit"
              className="w-full bg-gray-800 text-white font-bold py-3 px-8 rounded-md hover:bg-gray-700 transition-colors focus:outline-none"
              disabled={loading}
            >
              {loading ? t('login.loggingIn') : t('login.loginButton')}
            </Button>
          </form>

          <div className="mt-6 text-center">
            <button
              onClick={handleSignupLinkClick}
              className="text-blue-500 hover:text-blue-800 focus:outline-none font-bold text-sm"
            >
              {t('login.createAccount')}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export default LoginPage;