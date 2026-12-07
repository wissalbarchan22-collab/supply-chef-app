import { useState, useEffect } from 'react';
import { format, addDays, setHours, setMinutes, addMinutes } from 'date-fns';
import { useTranslation } from 'react-i18next';
import { fr, enUS } from 'date-fns/locale';

interface DeliveryTimeSlot {
  date: string;
  time: string;
}

interface CalendarOverlayProps {
  isOpen: boolean;
  onClose: () => void;
  onSelect: (slot: DeliveryTimeSlot) => void;
}

export default function CalendarOverlay({ isOpen, onClose, onSelect }: CalendarOverlayProps) {
  const { t, i18n } = useTranslation();
  const [selectedDate, setSelectedDate] = useState<string>('');
  const [selectedTime, setSelectedTime] = useState<string>('');
  const [dates, setDates] = useState<{ display: string; value: string }[]>([]);
  const [times, setTimes] = useState<{ display: string; value: string }[]>([]);

  const locale = i18n.language === 'fr' ? fr : enUS;

  useEffect(() => {
    const generatedDates = Array.from({ length: 30 }, (_, i) => {
      const date = addDays(new Date(), i);
      return {
        display: format(date, 'EEEE, MMMM d', { locale }),
        value: format(date, 'yyyy-MM-dd'),
      };
    });
    setDates(generatedDates);

    const startTime = setMinutes(setHours(new Date(), 7), 0);
    const endTime   = setMinutes(setHours(new Date(), 23), 0);
    const generatedTimes: { display: string; value: string }[] = [];
    let currentTime = startTime;

    const timeFormatString = i18n.language === 'fr' ? 'HH:mm' : 'p';

    while (currentTime <= endTime) {
      const nextTime = addMinutes(currentTime, 30);
      generatedTimes.push({
        display: `${format(currentTime, timeFormatString, { locale })} - ${format(nextTime, timeFormatString, { locale })}`,
        value: format(currentTime, 'HH:mm'),
      });
      currentTime = nextTime;
    }
    setTimes(generatedTimes);
  }, [locale, i18n.language]);

  const handleDone = () => {
    if (selectedDate && selectedTime) {
      /**
       * ✅ FIX: Build the Date without timezone-shift risk.
       * new Date('2026-03-27') is parsed as UTC midnight and can shift to the
       * previous calendar day in negative-offset timezones. Use the local
       * year/month/day constructor instead.
       */
      const [year, month, day] = selectedDate.split('-').map(Number);
      const dateObj = new Date(year, month - 1, day);

      /**
       * ✅ FIX: Pass the full 'EEEE, MMMM d, yyyy' display string (includes year).
       * SendOrder's parse() call uses this exact format:
       *   parse(selectedSlot.date, 'EEEE, MMMM d, yyyy', new Date(), { locale })
       * Passing only 'yyyy-MM-dd' (the raw value) caused "Invalid time value".
       */
      const formattedDate = format(dateObj, 'EEEE, MMMM d, yyyy', { locale });

      /**
       * ✅ FIX: Pass the display time string (e.g. "10:00 AM - 10:30 AM"),
       * not the raw 'HH:mm' value, since SendOrder only displays it, never parses it.
       */
      const selectedTimeObj = times.find(t => t.value === selectedTime);
      const formattedTime   = selectedTimeObj?.display ?? selectedTime;

      onSelect({ date: formattedDate, time: formattedTime });
    }
  };

  return (
    <div className={isOpen ? '' : 'hidden'}>
      {/* Backdrop */}
      <div className="fixed inset-0 bg-black/25 z-40" onClick={onClose} />

      {/* Sheet */}
      <div className="fixed inset-x-0 bottom-0 z-50 bg-white rounded-t-[24px] h-[60%] flex flex-col w-full">
        {/* Drag handle */}
        <div className="flex justify-center pt-2 w-full">
          <div className="w-16 h-1 bg-[#D9D9D9] rounded-2xl" />
        </div>

        {/* Header */}
        <div className="flex items-center justify-between p-4 w-full">
          <h2 className="font-switzer text-[18px] leading-[22.5px] font-medium text-[#3B403C]">
            {t('calendar.title')}
          </h2>
          <button
            onClick={handleDone}
            className="font-switzer text-[17px] leading-5 font-medium text-[#22C55E]"
          >
            {t('calendar.doneButton')}
          </button>
        </div>

        {/* Picker columns */}
        <div className="flex flex-1 overflow-hidden">
          {/* Dates */}
          <div className="w-1/2 overflow-y-auto border-r border-[#EBEDEC]">
            {dates.map((date, index) => (
              <button
                key={index}
                onClick={() => setSelectedDate(date.value)}
                className={`w-full h-[54px] flex items-center justify-center border-b border-[#EBEDEC] transition-colors ${
                  selectedDate === date.value ? 'bg-[#F1FCF1]' : 'hover:bg-gray-50'
                }`}
              >
                <span className="font-switzer font-normal text-[14px] leading-[17.5px] text-[#909891]">
                  {date.display}
                </span>
              </button>
            ))}
          </div>

          {/* Times */}
          <div className="w-1/2 overflow-y-auto">
            {times.map((time, index) => (
              <button
                key={index}
                onClick={() => setSelectedTime(time.value)}
                className={`w-full h-[54px] flex items-center justify-center border-b border-[#EBEDEC] transition-colors ${
                  selectedTime === time.value ? 'bg-[#F1FCF1]' : 'hover:bg-gray-50'
                }`}
              >
                <span className="font-switzer font-normal text-[14px] leading-[17.5px] text-[#909891]">
                  {time.display}
                </span>
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}