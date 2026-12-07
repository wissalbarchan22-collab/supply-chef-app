
import React, { useState, useRef, useEffect } from 'react';
import { format, addDays } from 'date-fns';

interface DeadlineOverlayProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (days: number) => void;
  baseDate: Date;
}

const DeadlineOverlay: React.FC<DeadlineOverlayProps> = ({ isOpen, onClose, onSave, baseDate }) => {
  const [selectedDaysIndex, setSelectedDaysIndex] = useState(6); // Default 7 days (index 6)
  const daysOptions = Array.from({ length: 30 }, (_, i) => i + 1);

  if (!isOpen) return null;

  const handleSave = () => {
    onSave(daysOptions[selectedDaysIndex]);
    onClose();
  };

  const WheelPicker = ({ 
    items, 
    selectedIndex, 
    setSelectedIndex 
  }: { 
    items: number[], 
    selectedIndex: number, 
    setSelectedIndex: (i: number) => void 
  }) => {
    const scrollRef = useRef<HTMLDivElement>(null);
    const itemHeight = 40;

    useEffect(() => {
      if (scrollRef.current) {
        scrollRef.current.scrollTop = selectedIndex * itemHeight;
      }
    }, [selectedIndex]);

    const handleScroll = () => {
      if (scrollRef.current) {
        const newIndex = Math.round(scrollRef.current.scrollTop / itemHeight);
        if (newIndex >= 0 && newIndex < items.length && newIndex !== selectedIndex) {
          setSelectedIndex(newIndex);
        }
      }
    };

    return (
      <div className="flex-1 relative">
        <div 
          ref={scrollRef}
          onScroll={handleScroll}
          className="h-[120px] overflow-y-scroll snap-y snap-mandatory scrollbar-hide py-[40px]"
          style={{ scrollbarWidth: 'none', msOverflowStyle: 'none' }}
        >
          <style>{`
            .scrollbar-hide::-webkit-scrollbar {
              display: none;
            }
          `}</style>
          {items.map((item, index) => (
            <div 
              key={index} 
              className={`h-[40px] flex items-center justify-center snap-center transition-all duration-200 ${
                index === selectedIndex 
                  ? 'opacity-100 font-bold text-gray-900 text-xl' 
                  : 'opacity-30 text-gray-400 text-lg'
              }`}
            >
              {item} {item === 1 ? 'day' : 'days'}
            </div>
          ))}
        </div>
      </div>
    );
  };

  const deadlineDate = addDays(baseDate, daysOptions[selectedDaysIndex]);

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black bg-opacity-40 transition-opacity duration-300">
      <div className="bg-white w-full max-w-md rounded-t-[24px] shadow-2xl overflow-hidden animate-in slide-in-from-bottom duration-300">
        {/* Handle */}
        <div className="flex justify-center pt-3">
          <div className="w-12 h-1 bg-gray-200 rounded-full" />
        </div>

        {/* Header */}
        <div className="pt-6 pb-2 text-center">
          <h2 className="text-xl font-semibold text-gray-800">Select Deadline</h2>
          <p className="text-sm text-gray-500 mt-1">Campaign will expire on {format(deadlineDate, 'EEEE, MMM dd')}</p>
        </div>

        {/* Picker Content */}
        <div className="relative px-12 flex items-center h-[120px] mb-8 mt-4">
          {/* Highlight selection bar */}
          <div className="absolute inset-x-8 top-1/2 -translate-y-1/2 h-[48px] bg-[#E8F5E9] rounded-[14px] -z-10" />
          
          <WheelPicker 
            items={daysOptions} 
            selectedIndex={selectedDaysIndex} 
            setSelectedIndex={setSelectedDaysIndex} 
          />
        </div>

        {/* Footer Buttons */}
        <div className="p-6 flex gap-4 bg-white border-t border-gray-50">
          <button 
            onClick={onClose}
            className="flex-1 h-[52px] rounded-full font-bold text-gray-800 border-2 border-[#1E8326] flex items-center justify-center transition-colors active:bg-gray-50"
          >
            Cancel
          </button>
          <button 
            onClick={handleSave}
            className="flex-1 h-[52px] rounded-full font-bold text-white bg-[#22972B] flex items-center justify-center transition-colors active:bg-[#1E8326]"
          >
            Save
          </button>
        </div>
      </div>
    </div>
  );
};

export default DeadlineOverlay;
