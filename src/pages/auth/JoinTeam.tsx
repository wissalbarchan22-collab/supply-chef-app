import React, { useState } from 'react';
import { ArrowLeft } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';

export default function JoinTeam() {
  const navigate = useNavigate();
  const [inviteCode, setInviteCode] = useState('');
  const { t } = useTranslation();

  const handleJoin = (e: React.FormEvent) => {
    e.preventDefault();
    navigate('/dashboard');
  };

  return (
    <div className="min-h-screen bg-white p-6">
      <button
        onClick={() => navigate(-1)}
        className="flex items-center text-gray-600 mb-6"
      >
        <ArrowLeft className="w-5 h-5 mr-2" />
        {t('auth.joinTeam.backButton')}
      </button>

      <div className="w-full max-w-md mx-auto">
        <h1 className="text-2xl font-semibold mb-4">{t('auth.joinTeam.title')}</h1>
        <p className="text-gray-600 mb-8">
          {t('auth.joinTeam.description')}
        </p>

        <form onSubmit={handleJoin} className="space-y-6">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              {t('auth.joinTeam.form.inviteCodeLabel')}
            </label>
            <input
              type="text"
              placeholder={t('auth.joinTeam.form.inviteCodePlaceholder')}
              className="w-full px-4 py-3 rounded-lg border border-gray-300 focus:ring-2 focus:ring-green-500 focus:border-transparent"
              value={inviteCode}
              onChange={(e) => setInviteCode(e.target.value)}
              required
            />
          </div>

          <button
            type="submit"
            className="w-full bg-green-500 text-white py-4 rounded-lg font-semibold hover:bg-green-600 transition-colors disabled:bg-gray-300 disabled:cursor-not-allowed"
            disabled={!inviteCode}
          >
            {t('auth.joinTeam.form.joinButton')}
          </button>
        </form>
      </div>
    </div>
  );
}