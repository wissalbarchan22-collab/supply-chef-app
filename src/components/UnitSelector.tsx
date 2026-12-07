import { useState, useEffect } from 'react';
import { ChevronDown } from 'lucide-react';
import { UnitService, Unit } from '../lib/services/units';

interface UnitSelectorProps {
  value: string;
  onChange: (unit: string) => void;
  className?: string;
  placeholder?: string;
  disabled?: boolean;
}

export default function UnitSelector({
  value,
  onChange,
  className = '',
  placeholder = 'Select unit',
  disabled = false
}: UnitSelectorProps) {
  const [units, setUnits] = useState<Unit[]>([]);
  const [loading, setLoading] = useState(true);
  const [isOpen, setIsOpen] = useState(false);

  useEffect(() => {
    const fetchUnits = async () => {
      try {
        const data = await UnitService.getCommonUnits();
        setUnits(data);
      } catch (error) {
        console.error('Error fetching units:', error);
      } finally {
        setLoading(false);
      }
    };

    fetchUnits();
  }, []);

  const handleSelect = (unit: Unit) => {
    onChange(unit.code);
    setIsOpen(false);
  };

  // Find the selected unit
  const selectedUnit = units.find(u => u.code === value);

  return (
    <div className="relative">
      <button
        type="button"
        className={`w-full h-14 px-4 rounded-lg border border-[#586159] flex items-center justify-between ${
          disabled ? 'bg-gray-100 cursor-not-allowed' : 'focus:ring-2 focus:ring-green-500 focus:border-transparent'
        } ${className}`}
        onClick={() => !disabled && setIsOpen(!isOpen)}
        disabled={disabled}
      >
        <span className={value ? 'text-[#111827]' : 'text-gray-400'}>
          {selectedUnit?.code || value || placeholder}
        </span>
        <ChevronDown className="w-5 h-5 text-gray-400" />
      </button>

      {isOpen && (
        <>
          <div 
            className="fixed inset-0 z-10"
            onClick={() => setIsOpen(false)}
          />
          <div className="absolute z-20 mt-1 w-full bg-white border border-gray-200 rounded-lg shadow-lg max-h-60 overflow-y-auto">
            {loading ? (
              <div className="p-4 text-center text-gray-500">Loading...</div>
            ) : (
              <>
                {units.map((unit) => (
                  <button
                    key={unit.id}
                    type="button"
                    className={`w-full px-4 py-3 text-left hover:bg-gray-50 ${
                      unit.code === value ? 'bg-green-50 text-green-600' : 'text-gray-700'
                    }`}
                    onClick={() => handleSelect(unit)}
                  >
                    <div className="flex items-center justify-between">
                      <span>{unit.code}</span>
                      <span className="text-sm text-gray-500">{unit.name}</span>
                    </div>
                  </button>
                ))}
              </>
            )}
          </div>
        </>
      )}
    </div>
  );
}