import React, { useState, useRef, useEffect } from 'react';
import { format, addDays, getHours, getMinutes } from 'date-fns';

interface ScheduleTimeOverlayProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (dateTime: string) => void;
}

const ScheduleTimeOverlay: React.FC<ScheduleTimeOverlayProps> = ({ isOpen, onClose, onSave }) => {
  const [selectedDateIndex, setSelectedDateIndex] = useState(0);
  const [selectedHourIndex, setSelectedHourIndex] = useState(0);
  const [selectedMinuteIndex, setSelectedMinuteIndex] = useState(0);
  const [selectedAmPmIndex, setSelectedAmPmIndex] = useState(0);

  const dateObjects = Array.from({ length: 30 }, (_, i) => addDays(new Date(), i));
  const dateDisplayStrings = dateObjects.map(d => format(d, 'EEEE, dd/MM/yyyy'));

  const hours = Array.from({ length: 12 }, (_, i) => (i + 1).toString().padStart(2, '0'));
  const minutes = Array.from({ length: 60 }, (_, i) => i.toString().padStart(2, '0'));
  const amPm = ['AM', 'PM'];

  useEffect(() => {
    if (isOpen) {
      const now = new Date();
      let currentHour = getHours(now);
      const currentMinute = getMinutes(now);
      const isPm = currentHour >= 12;
      
      let displayHour = currentHour % 12;
      if (displayHour === 0) displayHour = 12;

      setSelectedDateIndex(0);
      setSelectedHourIndex(displayHour - 1);
      setSelectedMinuteIndex(currentMinute);
      setSelectedAmPmIndex(isPm ? 1 : 0);
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const handleSave = () => {
    const selectedDate = dateObjects[selectedDateIndex];
    let hour = parseInt(hours[selectedHourIndex], 10);
    const minute = parseInt(minutes[selectedMinuteIndex], 10);
    const isPM = amPm[selectedAmPmIndex] === 'PM';

    if (isPM && hour < 12) {
      hour += 12;
    } else if (!isPM && hour === 12) { // Handle midnight (12 AM)
      hour = 0;
    }

    const finalDate = new Date(selectedDate.getFullYear(), selectedDate.getMonth(), selectedDate.getDate(), hour, minute);

    // Always pass the robust ISO string to the callback
    onSave(finalDate.toISOString());
    onClose();
  };

  const WheelPicker = ({ 
    items, 
    selectedIndex, 
    setSelectedIndex,
    widthClass = "flex-1",
    alignClass = "text-center"
  }: { 
    items: string[], 
    selectedIndex: number, 
    setSelectedIndex: (i: number) => void,
    widthClass?: string,
    alignClass?: string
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
      <div className={`${widthClass} relative`}>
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
              className={`h-[40px] flex items-center ${alignClass} justify-center snap-center transition-all duration-200 whitespace-nowrap px-1 ${
                index === selectedIndex 
                  ? 'opacity-100 font-bold text-gray-900 text-[17px]' 
                  : 'opacity-30 text-gray-400 text-[15px]'
              }`}
            >
              {item}
            </div>
          ))}
        </div>
      </div>
    );
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black bg-opacity-40 transition-opacity duration-300">
      <div className="bg-white w-full max-w-md rounded-t-[24px] shadow-2xl overflow-hidden animate-in slide-in-from-bottom duration-300">
        <div className="flex justify-center pt-3">
          <div className="w-12 h-1 bg-gray-200 rounded-full" />
        </div>
        <div className="pt-6 pb-2 text-center">
          <h2 className="text-xl font-semibold text-gray-800">Schedule time</h2>
        </div>
        <div className="relative px-4 flex items-center h-[120px] mb-8">
          <div className="absolute inset-x-4 top-1/2 -translate-y-1/2 h-[48px] bg-[#E8F5E9] rounded-[14px] -z-10" />
          <WheelPicker 
            items={dateDisplayStrings} 
            selectedIndex={selectedDateIndex} 
            setSelectedIndex={setSelectedDateIndex} 
            widthClass="flex-[3]"
            alignClass="justify-start pl-4"
          />
          <WheelPicker 
            items={hours} 
            selectedIndex={selectedHourIndex} 
            setSelectedIndex={setSelectedHourIndex} 
            widthClass="flex-1"
          />
          <WheelPicker 
            items={minutes} 
            selectedIndex={selectedMinuteIndex} 
            setSelectedIndex={setSelectedMinuteIndex} 
            widthClass="flex-1"
          />
          <WheelPicker 
            items={amPm} 
            selectedIndex={selectedAmPmIndex} 
            setSelectedIndex={setSelectedAmPmIndex} 
            widthClass="flex-1"
          />
        </div>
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

export default ScheduleTimeOverlay;
