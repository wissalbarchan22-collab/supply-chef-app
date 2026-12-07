import { useState } from 'react';
import { ArrowLeft, MapPin } from 'lucide-react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useBusiness } from '../../lib/context/BusinessContext';

interface BusinessProfileData {
  businessName: string;
  deliveryAddress: string;
  businessType: string;
}

export default function SupplierProfile() {
  const navigate = useNavigate();
  const location = useLocation();
  const { addBusiness, setActiveBusiness } = useBusiness();
  const email = location.state?.email;
  
  const [formData, setFormData] = useState<BusinessProfileData>({
    businessName: '',
    deliveryAddress: '',
    businessType: 'producer',
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleContinue = async () => {
    setLoading(true);
    setError(null);
    try {
      const newBusiness = await addBusiness({
        name: formData.businessName,
        address: formData.deliveryAddress,
        type: 'supplier',
        supplier_type: formData.businessType,
      });

      if (newBusiness) {
        await setActiveBusiness(newBusiness);
        navigate('/business-success', { state: { email: email } });
      } else {
        setError('Failed to create business. Please try again.');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'An unexpected error occurred.');
    } finally {
      setLoading(false);
    }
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
        <div className="space-y-1 mb-8">
          <div className="flex space-x-2">
            <div className="h-1 flex-1 rounded bg-green-500" />
            <div className="h-1 flex-1 rounded bg-green-500" />
            <div className="h-1 flex-1 rounded bg-green-500" />
          </div>
        </div>

        <h1 className="text-2xl font-semibold mb-4">Create Your Supplier Profile</h1>
        <p className="text-gray-600 mb-8">
          Let's get your supplier business up and running. Fill in the details to create your new business profile.
        </p>

        {error && <p className="text-red-500 mb-4">{error}</p>}

        <div className="space-y-6 mb-8">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Business name
            </label>
            <input
              type="text"
              placeholder="Enter your business name"
              className="w-full px-4 py-3 rounded-lg border border-gray-300 focus:ring-2 focus:ring-green-500 focus:border-transparent"
              value={formData.businessName}
              onChange={(e) => setFormData({ ...formData, businessName: e.target.value })}
              required
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Business address
            </label>
            <div className="relative">
              <input
                type="text"
                placeholder="Enter your business address"
                className="w-full px-4 py-3 pl-10 rounded-lg border border-gray-300 focus:ring-2 focus:ring-green-500 focus:border-transparent"
                value={formData.deliveryAddress}
                onChange={(e) => setFormData({ ...formData, deliveryAddress: e.target.value })}
                required
              />
              <MapPin className="absolute left-3 top-3.5 w-5 h-5 text-gray-400" />
            </div>
          </div>

          <div>
            <h3 className="text-lg font-medium mb-4">What type of supplier are you?</h3>
            
            <div className="space-y-3">
              <button
                type="button"
                className={`w-full p-4 rounded-lg border-2 ${
                  formData.businessType === 'producer' 
                    ? 'border-green-500 bg-green-50' 
                    : 'border-gray-200 hover:border-green-500'
                } transition-colors text-left`}
                onClick={() => setFormData({ ...formData, businessType: 'producer' })}
              >
                <div className="flex items-center justify-between">
                  <div>
                    <h4 className="font-medium">Producer</h4>
                    <p className="text-sm text-gray-600">You grow or produce your own products.</p>
                  </div>
                  {formData.businessType === 'producer' && (
                    <div className="w-6 h-6 rounded-full bg-green-500 flex items-center justify-center">
                      <svg className="w-4 h-4 text-white" viewBox="0 0 20 20" fill="currentColor">
                        <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                      </svg>
                    </div>
                  )}
                </div>
              </button>

              <button
                type="button"
                className={`w-full p-4 rounded-lg border-2 ${
                  formData.businessType === 'distributor' 
                    ? 'border-green-500 bg-green-50' 
                    : 'border-gray-200 hover:border-green-500'
                } transition-colors text-left`}
                onClick={() => setFormData({ ...formData, businessType: 'distributor' })}
              >
                <div className="flex items-center justify-between">
                  <div>
                    <h4 className="font-medium">Distributor</h4>
                    <p className="text-sm text-gray-600">You distribute products from various producers.</p>
                  </div>
                  {formData.businessType === 'distributor' && (
                    <div className="w-6 h-6 rounded-full bg-green-500 flex items-center justify-center">
                      <svg className="w-4 h-4 text-white" viewBox="0 0 20 20" fill="currentColor">
                        <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                      </svg>
                    </div>
                  )}
                </div>
              </button>
            </div>
          </div>
        </div>

        <button
          onClick={handleContinue}
          className="w-full bg-green-500 text-white py-4 rounded-lg font-semibold hover:bg-green-600 transition-colors"
          disabled={!formData.businessName || !formData.deliveryAddress || loading}
        >
          {loading ? 'Creating Business...' : 'Create My Business'}
        </button>
      </div>
    </div>
  );
}
