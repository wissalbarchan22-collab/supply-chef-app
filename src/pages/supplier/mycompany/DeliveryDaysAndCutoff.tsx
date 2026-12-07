import { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { Clock, ArrowLeft, Loader2 } from 'lucide-react';
import { supabase } from '@/lib/supabase/client';

// --- CONSTANTS ---
const days = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

// --- TYPES ---
interface FormState {
  deliveryDaysEnabled: boolean;
  selectedDays: string[];
  cutoffTimeEnabled: boolean;
  cutoffTime: string;
}

interface Toast {
  message: string;
  type: 'success' | 'error';
}

// --- TOGGLE SWITCH ---
const ToggleSwitch = ({
  checked,
  onChange,
}: {
  checked: boolean;
  onChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
}) => (
  <label className="relative inline-flex items-center cursor-pointer">
    <input
      type="checkbox"
      checked={checked}
      onChange={onChange}
      className="sr-only peer"
    />
    <div className="w-14 h-8 bg-gray-200 rounded-full peer peer-focus:outline-none peer-focus:ring-2 peer-focus:ring-green-300 dark:peer-focus:ring-green-800 dark:bg-gray-700 peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-1 after:left-[4px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-6 after:w-6 after:transition-all dark:border-gray-600 peer-checked:bg-green-600"></div>
  </label>
);

// --- CUSTOM HOOK ---
const useDeliverySettings = () => {
  const [supplierId, setSupplierId] = useState<string | null>(null);
  const [formState, setFormState] = useState<FormState>({
    deliveryDaysEnabled: true,
    selectedDays: [],
    cutoffTimeEnabled: true,
    cutoffTime: '18:00',
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState<Toast | null>(null);

  const initialFormState = useRef<FormState | null>(null);

  const isDirty =
    initialFormState.current !== null &&
    JSON.stringify(formState) !== JSON.stringify(initialFormState.current);

  useEffect(() => {
    loadSettings();
  }, []);

  useEffect(() => {
    if (toast) {
      const timer = setTimeout(
        () => setToast(null),
        toast.type === 'success' ? 3000 : 4000
      );
      return () => clearTimeout(timer);
    }
  }, [toast]);

  const loadSettings = async () => {
    setLoading(true);

    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      setToast({ message: 'User not authenticated.', type: 'error' });
      setLoading(false);
      return;
    }

    const { data: business, error: businessError } = await supabase
      .from('businesses')
      .select('id')
      .eq('user_id', user.id)
      .single();

    if (businessError || !business) {
      setToast({ message: 'Business not found.', type: 'error' });
      setLoading(false);
      return;
    }

    const { data: supplier, error: supplierError } = await supabase
      .from('suppliers')
      .select('id, delivery_days, delivery_days_enabled, cutoff_time, cutoff_time_enabled')
      .eq('business_id', business.id)
      .single();

    if (supplierError || !supplier) {
      setToast({ message: 'Supplier profile not found.', type: 'error' });
      setLoading(false);
      return;
    }

    setSupplierId(supplier.id);

    const loaded: FormState = {
      deliveryDaysEnabled: supplier.delivery_days_enabled ?? true,
      selectedDays: supplier.delivery_days ?? [],
      cutoffTimeEnabled: supplier.cutoff_time_enabled ?? true,
      cutoffTime: supplier.cutoff_time ?? '18:00',
    };

    setFormState(loaded);
    initialFormState.current = loaded;

    setLoading(false);
  };

  const toggleDay = (day: string) => {
    setFormState((prev) => {
      const already = prev.selectedDays.includes(day);
      return {
        ...prev,
        selectedDays: already
          ? prev.selectedDays.filter((d) => d !== day)
          : [...prev.selectedDays, day],
      };
    });
  };

  const setField = <K extends keyof FormState>(key: K, value: FormState[K]) => {
    setFormState((prev) => ({ ...prev, [key]: value }));
  };

  const handleSave = async () => {
    if (!supplierId) {
      setToast({ message: 'Cannot save. Supplier not loaded.', type: 'error' });
      return;
    }

    setSaving(true);

    const { error } = await supabase
      .from('suppliers')
      .update({
        delivery_days: formState.deliveryDaysEnabled ? formState.selectedDays : [],
        delivery_days_enabled: formState.deliveryDaysEnabled,
        cutoff_time: formState.cutoffTimeEnabled ? formState.cutoffTime : null,
        cutoff_time_enabled: formState.cutoffTimeEnabled,
      })
      .eq('id', supplierId);

    if (error) {
      setToast({ message: error.message, type: 'error' });
    } else {
      initialFormState.current = { ...formState };
      setToast({ message: 'Delivery settings saved!', type: 'success' });
    }

    setSaving(false);
  };

  return {
    formState,
    loading,
    saving,
    isDirty,
    toast,
    toggleDay,
    setField,
    handleSave,
  };
};

interface DeliveryDaysAndCutoffProps {
  embedded?: boolean;
  onBack?: () => void;
}

// --- COMPONENT ---
export default function DeliveryDaysAndCutoff({ embedded = false, onBack }: DeliveryDaysAndCutoffProps) {
  const navigate = useNavigate();
  const handleBack = onBack ?? (() => navigate(-1));

  const {
    formState,
    loading,
    saving,
    isDirty,
    toast,
    toggleDay,
    setField,
    handleSave,
  } = useDeliverySettings();

  if (loading) {
    return (
      <div className={embedded ? 'h-full' : 'min-h-screen bg-white'}>
        <div className="max-w-4xl mx-auto animate-pulse">
          {!embedded && (
            <div className="flex items-center gap-3 px-4 md:px-8 py-4 md:py-6 border-b border-gray-200">
              <div className="w-6 h-6 bg-gray-200 rounded"></div>
              <div className="h-7 bg-gray-200 rounded w-64"></div>
            </div>
          )}
          <div className="px-4 md:px-8 py-6 max-w-2xl mx-auto space-y-6">
            <div className="bg-gray-100 rounded-lg h-40"></div>
            <div className="bg-gray-100 rounded-lg h-32"></div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className={embedded ? 'h-full overflow-y-auto' : 'min-h-screen bg-white'}>
      <div className="max-w-4xl mx-auto">

        {/* Header — only show back button when not embedded */}
        {!embedded && (
          <div className="flex items-center gap-3 md:gap-6 px-4 md:px-8 py-4 md:py-6 border-b border-gray-200">
            <button onClick={handleBack} className="p-2 -ml-2">
              <ArrowLeft className="w-5 md:w-6 h-5 md:h-6 text-gray-900" />
            </button>
            <h1 className="text-xl md:text-2xl lg:text-3xl text-gray-900 font-normal">
              My delivery days & cut off time
            </h1>
          </div>
        )}

        <div className="px-4 md:px-8 py-6">
          <div className="max-w-2xl mx-auto">

            {/* Delivery Days Section */}
            <div className="bg-gray-50 rounded-lg p-4 md:p-6 mb-6">
              <div className="flex items-center justify-between">
                <div className="flex-1 pr-4">
                  <h2 className="text-lg md:text-xl font-semibold text-gray-900">
                    Enable delivery days
                  </h2>
                  <p className="text-sm text-gray-600 mt-1">
                    Set the standard delivery days for all customers.
                  </p>
                </div>
                <ToggleSwitch
                  checked={formState.deliveryDaysEnabled}
                  onChange={(e) => setField('deliveryDaysEnabled', e.target.checked)}
                />
              </div>

              {formState.deliveryDaysEnabled && (
                <div className="grid grid-cols-4 gap-3 mt-6">
                  {days.map((day) => (
                    <button
                      key={day}
                      onClick={() => toggleDay(day)}
                      className={`py-3 px-2 text-center rounded-full font-semibold text-sm md:text-base transition-colors ${
                        formState.selectedDays.includes(day)
                          ? 'bg-green-600 text-white'
                          : 'bg-gray-200 text-gray-700 hover:bg-gray-300'
                      }`}
                    >
                      {day}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Cutoff Time Section */}
            <div className="bg-gray-50 rounded-lg p-4 md:p-6">
              <div className="flex items-center justify-between">
                <div className="flex-1 pr-4">
                  <h2 className="text-lg md:text-xl font-semibold text-gray-900">
                    Enable cutoff time
                  </h2>
                  <p className="text-sm text-gray-600 mt-1">
                    Choose the latest time customers can place orders for next-day delivery.
                  </p>
                </div>
                <ToggleSwitch
                  checked={formState.cutoffTimeEnabled}
                  onChange={(e) => setField('cutoffTimeEnabled', e.target.checked)}
                />
              </div>

              {formState.cutoffTimeEnabled && (
                <div className="mt-6">
                  <label
                    htmlFor="cutoffTime"
                    className="block text-gray-700 text-sm font-medium mb-2"
                  >
                    Set cutoff time
                  </label>
                  <div className="relative">
                    <Clock className="absolute left-3.5 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-500 pointer-events-none" />
                    <input
                      id="cutoffTime"
                      type="time"
                      value={formState.cutoffTime}
                      onChange={(e) => setField('cutoffTime', e.target.value)}
                      className="w-full pl-12 pr-4 py-3 border border-gray-300 rounded-lg bg-white text-gray-900 text-base focus:outline-none focus:ring-2 focus:ring-green-500 focus:border-transparent"
                    />
                  </div>
                </div>
              )}
            </div>

            {/* Save button */}
            <button
              onClick={handleSave}
              disabled={saving || !isDirty}
              className="w-full mt-6 bg-green-600 text-white rounded-full py-3 md:py-4 text-base md:text-lg font-medium hover:bg-green-700 shadow-lg transition-colors flex items-center justify-center disabled:bg-gray-300 disabled:text-gray-400 disabled:shadow-none disabled:cursor-not-allowed"
            >
              {saving ? (
                <>
                  <Loader2 className="w-6 h-6 mr-2 animate-spin" />
                  Saving...
                </>
              ) : (
                'Save'
              )}
            </button>
          </div>
        </div>
      </div>

      {toast && (
        <div
          className={`fixed bottom-4 left-1/2 -translate-x-1/2 rounded-full px-6 py-3 shadow-lg z-50 text-white text-sm font-medium ${
            toast.type === 'success' ? 'bg-green-600' : 'bg-red-600'
          }`}
        >
          {toast.message}
        </div>
      )}
    </div>
  );
}