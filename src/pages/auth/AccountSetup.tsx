import React, { useState, useEffect } from 'react';
import { ArrowLeft, Eye, EyeOff } from 'lucide-react';
import { useNavigate, useLocation } from 'react-router-dom';
import { supabase } from '../../lib/supabase';
import { useTranslation } from 'react-i18next';

const getStoredFormData = (): { fullName: string; email: string; phone: string; termsAccepted: boolean; password: string } => {
  const storedData = localStorage.getItem('accountFormData');
  return storedData ? JSON.parse(storedData) : {
    fullName: '',
    email: '',
    phone: '',
    termsAccepted: false,
    password: ''
  };
};

export default function AccountSetup() {
  const navigate = useNavigate();
  const location = useLocation();
  const countryCode = location.state?.countryCode || '+1';
  const { t } = useTranslation();

  const [formData, setFormData] = useState(getStoredFormData());
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showPassword, setShowPassword] = useState(false);

  useEffect(() => {
    localStorage.setItem('accountFormData', JSON.stringify(formData));
  }, [formData]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.termsAccepted) {
      setError(t('auth.accountSetup.error.termsRequired'));
      return;
    }
    setLoading(true);
    setError(null);

    try {
      const { data: authData, error: signUpError } = await supabase.auth.signUp({
        email: formData.email,
        password: formData.password,
        options: {
          data: {
            full_name: formData.fullName,
            phone: `${countryCode}${formData.phone}`
          }
        }
      });

      if (signUpError) throw signUpError;
      if (!authData.user) throw new Error(t('auth.accountSetup.error.userRegistrationFailed'));

      navigate('/business-type', { state: { email: formData.email } });

    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : t('error.unexpected');
      setError(errorMessage);
      console.error('Signup error:', errorMessage);
    } finally {
      setLoading(false);
    }
  };

  const handleCountrySelect = () => {
    localStorage.setItem('accountFormData', JSON.stringify(formData));
    navigate('/country-selector', { state: { from: location.pathname } });
  };

  return (
    <div className="min-h-screen bg-white p-6">
      <button onClick={() => navigate(-1)} className="flex items-center text-gray-600 mb-6">
        <ArrowLeft className="w-5 h-5 mr-2" />
        {t('general.backButton')}
      </button>

      <div className="w-full max-w-md mx-auto">
        <div className="space-y-1 mb-8">
          <div className="flex space-x-2">
            <div className="h-1 flex-1 rounded bg-green-500" />
            <div className="h-1 flex-1 rounded bg-gray-200" />
            <div className="h-1 flex-1 rounded bg-gray-200" />
          </div>
        </div>

        <h1 className="text-2xl font-semibold mb-4">{t('auth.accountSetup.title')}</h1>
        <p className="text-gray-600 mb-8">{t('auth.accountSetup.description')}</p>

        {error && (
          <div className="mb-6 p-4 bg-red-50 border border-red-200 rounded-lg text-red-600">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-6">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              {t('auth.accountSetup.form.fullName.label')}
            </label>
            <input
              type="text"
              placeholder={t('auth.accountSetup.form.fullName.placeholder')}
              className="w-full px-4 py-3 rounded-lg border border-gray-300 focus:ring-2 focus:ring-green-500 focus:border-transparent"
              value={formData.fullName}
              onChange={(e) => setFormData({ ...formData, fullName: e.target.value })}
              required
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              {t('auth.accountSetup.form.email.label')}
            </label>
            <input
              type="email"
              placeholder={t('auth.accountSetup.form.email.placeholder')}
              className="w-full px-4 py-3 rounded-lg border border-gray-300 focus:ring-2 focus:ring-green-500 focus:border-transparent"
              value={formData.email}
              onChange={(e) => setFormData({ ...formData, email: e.target.value })}
              required
            />
          </div>

          {/* Password field with visibility toggle */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              {t('auth.accountSetup.form.password.label')}
            </label>
            <div className="relative">
              <input
                type={showPassword ? 'text' : 'password'}
                placeholder={t('auth.accountSetup.form.password.placeholder')}
                className="w-full px-4 py-3 pr-12 rounded-lg border border-gray-300 focus:ring-2 focus:ring-green-500 focus:border-transparent"
                value={formData.password}
                onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                required
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 focus:outline-none"
                tabIndex={-1}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
              >
                {showPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
              </button>
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              {t('auth.accountSetup.form.phone.label')}
            </label>
            <div className="flex">
              <button
                type="button"
                onClick={handleCountrySelect}
                className="px-4 py-3 rounded-l-lg border border-r-0 border-gray-300 bg-gray-50 hover:bg-gray-100"
              >
                {countryCode}
              </button>
              <input
                type="tel"
                placeholder={t('auth.accountSetup.form.phone.placeholder')}
                className="flex-1 px-4 py-3 rounded-r-lg border border-gray-300 focus:ring-2 focus:ring-green-500 focus:border-transparent"
                value={formData.phone}
                onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                required
              />
            </div>
          </div>

          <div className="flex items-start space-x-3">
            <input
              id="terms"
              type="checkbox"
              className="h-4 w-4 mt-1 text-green-600 border-gray-300 rounded focus:ring-green-500"
              checked={formData.termsAccepted}
              onChange={(e) => setFormData({ ...formData, termsAccepted: e.target.checked })}
              required
            />
            <label htmlFor="terms" className="text-sm text-gray-600">
              {t('auth.accountSetup.form.terms.prefix')}{' '}
              <a href="#" className="text-green-600 underline">{t('auth.accountSetup.form.terms.termsLink')}</a>
              {' '}{t('auth.accountSetup.form.terms.and')}{' '}
              <a href="#" className="text-green-600 underline">{t('auth.accountSetup.form.terms.privacyLink')}</a>
            </label>
          </div>

          <button
            type="submit"
            className="w-full bg-green-500 text-white py-4 rounded-lg font-semibold hover:bg-green-600 transition-colors disabled:bg-gray-300 disabled:cursor-not-allowed flex items-center justify-center"
            disabled={!formData.fullName || !formData.email || !formData.phone || !formData.termsAccepted || loading}
          >
            {loading ? (
              <div className="w-6 h-6 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
            ) : (
              t('general.continueButton')
            )}
          </button>
        </form>
      </div>
    </div>
  );
}