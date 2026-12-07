import { useEffect } from 'react';
import { Check } from 'lucide-react';

interface TeamMemberSuccessProps {
  name: string;
  inviteCode: string;
  onComplete: () => void;
}

export default function TeamMemberSuccess({ name, inviteCode, onComplete }: TeamMemberSuccessProps) {
  useEffect(() => {
    const timer = setTimeout(() => {
      onComplete();
    }, 2000);

    return () => clearTimeout(timer);
  }, [onComplete]);

  return (
    <div className="fixed inset-0 bg-[#22C55E] flex flex-col items-center justify-center p-4 animate-fade-in z-50">
      <div className="w-20 h-20 bg-white rounded-full flex items-center justify-center mb-6">
        <Check className="w-12 h-12 text-[#22C55E]" />
      </div>
      <h1 className="text-3xl font-bold text-white text-center mb-4">
        {name} has been added
      </h1>
      <p className="text-lg text-white/90 text-center">
        Invite code: {inviteCode}
      </p>
    </div>
  );
}