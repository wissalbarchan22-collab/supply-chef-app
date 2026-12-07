import { ArrowLeft } from 'lucide-react';
import { useNavigate, useLocation } from 'react-router-dom';

const countries = [
  { code: '+212', name: 'Morocco' },
  { code: '+1', name: 'United States' },
  { code: '+44', name: 'United Kingdom' },
  { code: '+81', name: 'Japan' },
  { code: '+33', name: 'France' },
  { code: '+49', name: 'Germany' },
  { code: '+39', name: 'Italy' },
];

export default function CountrySelector() {
  const navigate = useNavigate();
  const location = useLocation();

  const handleCountrySelect = (countryCode: string) => {
    // Navigate back to the 'from' path passed in state, which should be the account setup page.
    // Also, pass the selected countryCode back in the state.
    const fromPath = location.state?.from || '/account-setup';
    navigate(fromPath, { state: { countryCode } });
  };

  return (
    <div className="min-h-screen bg-white p-6">
      <button
        onClick={() => navigate(-1)}
        className="flex items-center text-gray-600 mb-6"
      >
        <ArrowLeft className="w-5 h-5 mr-2" />
        Back
      </button>

      <div className="w-full max-w-md mx-auto">
        <h1 className="text-2xl font-semibold mb-4">Select Your Country</h1>
        <p className="text-gray-600 mb-8">
          Choose your country code for phone number verification.
        </p>

        <div className="space-y-2">
          {countries.map((country) => (
            <button
              key={country.code}
              onClick={() => handleCountrySelect(country.code)}
              className="w-full p-4 rounded-lg border border-gray-200 hover:border-green-500 transition-colors text-left flex items-center"
            >
              <span className="text-gray-600 w-16">{country.code}</span>
              <span className="flex-1">{country.name}</span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
