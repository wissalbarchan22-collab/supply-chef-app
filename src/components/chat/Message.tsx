import { useRef, useState } from 'react';
import { Check, CheckCheck, Play, Pause, FileText, Reply } from 'lucide-react';
import { OrderWithDetails } from '../../lib/services/orders';

// ─── Types ────────────────────────────────────────────────────────────────────

export interface ReplyPreview {
  id: string;
  senderName: string;
  text?: string;
  messageType?: string;
}

interface MessageProps {
  id: string;
  isSender: boolean;
  text?: string;
  sender: { name: string; role: string; avatar?: string };
  timestamp: string;
  status: 'sent' | 'delivered' | 'read';
  attachment?: {
    type: 'image' | 'document' | 'order' | 'audio';
    url?: string;
    name?: string;
    order?: OrderWithDetails;
    durationSeconds?: number;
  };
  replyTo?: ReplyPreview | null;           // quoted message shown above bubble
  onViewDetails: (order: OrderWithDetails) => void;
  onSwipeReply?: (id: string) => void;     // called when user swipes to reply
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

const DocumentIcon = ({ className }: { className?: string }) => (
  <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor"
    strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
    <polyline points="14 2 14 8 20 8" />
    <line x1="16" y1="13" x2="8" y2="13" />
    <line x1="16" y1="17" x2="8" y2="17" />
    <polyline points="10 9 9 9 8 9" />
  </svg>
);

const StatusIcon = ({ status }: { status: 'sent' | 'delivered' | 'read' }) => {
  if (status === 'read')      return <CheckCheck className="w-4 h-4 text-blue-500" />;
  if (status === 'delivered') return <CheckCheck className="w-4 h-4 text-gray-400" />;
  return <Check className="w-4 h-4 text-gray-400" />;
};

const fmtDuration = (sec: number) => {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
};

// ─── Audio player sub-component ───────────────────────────────────────────────

function AudioBubble({ url, durationSeconds = 0, isSender }: {
  url: string; durationSeconds?: number; isSender: boolean;
}) {
  const audioRef  = useRef<HTMLAudioElement>(null);
  const [playing, setPlaying]   = useState(false);
  const [elapsed, setElapsed]   = useState(0);
  const total = durationSeconds || elapsed;

  const toggle = () => {
    const a = audioRef.current;
    if (!a) return;
    if (playing) { a.pause(); setPlaying(false); }
    else         { a.play();  setPlaying(true);  }
  };

  const barColor  = isSender ? 'bg-white/40'   : 'bg-gray-300';
  const fillColor = isSender ? 'bg-white'       : 'bg-[#22972B]';
  const btnColor  = isSender ? 'bg-white/20 hover:bg-white/30' : 'bg-[#22972B]/10 hover:bg-[#22972B]/20';
  const iconColor = isSender ? 'text-white'     : 'text-[#22972B]';
  const timeColor = isSender ? 'text-white/80'  : 'text-gray-500';

  const pct = total > 0 ? Math.min((elapsed / total) * 100, 100) : 0;

  return (
    <div className="flex items-center gap-2 w-48 mt-1">
      <audio
        ref={audioRef}
        src={url}
        onTimeUpdate={() => setElapsed(Math.floor(audioRef.current?.currentTime ?? 0))}
        onEnded={() => { setPlaying(false); setElapsed(0); }}
      />
      <button onClick={toggle} className={`w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0 transition-colors ${btnColor}`}>
        {playing
          ? <Pause  className={`w-4 h-4 ${iconColor}`} />
          : <Play   className={`w-4 h-4 ${iconColor} ml-0.5`} />}
      </button>
      {/* waveform bar */}
      <div className="flex-1 flex flex-col gap-1">
        <div className={`h-1.5 rounded-full overflow-hidden ${barColor}`}>
          <div className={`h-full rounded-full transition-all ${fillColor}`} style={{ width: `${pct}%` }} />
        </div>
        <span className={`text-[10px] ${timeColor}`}>
          {playing ? fmtDuration(elapsed) : fmtDuration(total)}
        </span>
      </div>
    </div>
  );
}

// ─── Reply quote strip ────────────────────────────────────────────────────────

function ReplyQuote({ reply, isSender }: { reply: ReplyPreview; isSender: boolean }) {
  const border = isSender ? 'border-white/60' : 'border-[#22972B]';
  const bg     = isSender ? 'bg-white/20'     : 'bg-gray-100';
  const name   = isSender ? 'text-white/90'   : 'text-[#22972B]';
  const body   = isSender ? 'text-white/70'   : 'text-gray-500';

  const preview =
    reply.messageType === 'audio'    ? '🎤 Voice message'
    : reply.messageType === 'image'  ? '📷 Photo'
    : reply.messageType === 'document' ? '📄 Document'
    : reply.text ?? '';

  return (
    <div className={`rounded-lg px-2.5 py-1.5 mb-1 border-l-[3px] ${border} ${bg}`}>
      <p className={`text-[11px] font-semibold ${name}`}>{reply.senderName}</p>
      <p className={`text-[11px] truncate ${body}`}>{preview}</p>
    </div>
  );
}

// ─── Main Message component ───────────────────────────────────────────────────

export const Message = ({
  id,
  isSender,
  text,
  sender,
  timestamp,
  status,
  attachment,
  replyTo,
  onViewDetails,
  onSwipeReply,
}: MessageProps) => {

  // ── Swipe-to-reply ─────────────────────────────────────────────────────────
  const touchStartX = useRef<number>(0);
  const [swipeOffset, setSwipeOffset] = useState(0);
  const [showReplyHint, setShowReplyHint] = useState(false);
  const SWIPE_THRESHOLD = 60;

  const onTouchStart = (e: React.TouchEvent) => {
    touchStartX.current = e.touches[0].clientX;
  };
  const onTouchMove = (e: React.TouchEvent) => {
    if (!onSwipeReply) return;
    const dx = e.touches[0].clientX - touchStartX.current;
    // allow swipe in the "away from edge" direction for both sides
    const dir = isSender ? -1 : 1;
    const delta = dx * dir;
    if (delta > 0) {
      setSwipeOffset(Math.min(delta, SWIPE_THRESHOLD + 10));
      setShowReplyHint(delta > SWIPE_THRESHOLD * 0.6);
    }
  };
  const onTouchEnd = () => {
    if (swipeOffset >= SWIPE_THRESHOLD && onSwipeReply) onSwipeReply(id);
    setSwipeOffset(0);
    setShowReplyHint(false);
  };

  // ── Styles (unchanged from original) ──────────────────────────────────────
  const bubbleClass = isSender
    ? 'bg-[#22972B] text-white rounded-t-2xl rounded-bl-2xl'
    : 'bg-[#EBEDEC] text-[#3B403C] rounded-t-2xl rounded-br-2xl';
  const alignmentClass  = isSender ? 'justify-end'  : 'justify-start';
  const cardBgClass     = isSender ? 'bg-white'      : 'bg-gray-50';
  const cardColorClass  = isSender ? 'text-black'    : 'text-gray-800';
  const cardHoverBgClass= isSender ? 'hover:bg-gray-200' : 'hover:bg-white';

  const translateX = isSender
    ? `translateX(-${swipeOffset}px)`
    : `translateX(${swipeOffset}px)`;

  return (
    <div
      className={`flex items-start gap-2.5 ${alignmentClass} relative`}
      onTouchStart={onTouchStart}
      onTouchMove={onTouchMove}
      onTouchEnd={onTouchEnd}
    >
      {/* Reply hint icon — appears behind the bubble during swipe */}
      {showReplyHint && (
        <div className={`absolute top-2 ${isSender ? 'right-12' : 'left-12'} z-0`}>
          <div className="w-8 h-8 rounded-full bg-gray-200 flex items-center justify-center">
            <Reply className="w-4 h-4 text-gray-500" />
          </div>
        </div>
      )}

      {!isSender && (
        <img className="w-8 h-8 rounded-full z-10"
          src={sender.avatar || 'https://via.placeholder.com/32'}
          alt={`${sender.name} avatar`} />
      )}

      <div
        className="flex flex-col gap-1 w-fit max-w-[306px] z-10"
        style={{ transform: translateX, transition: swipeOffset === 0 ? 'transform 0.2s ease' : 'none' }}
      >
        <div className={`flex flex-col gap-1 leading-1.5 p-3 ${bubbleClass}`}>

          {/* Reply quote (shown inside bubble) */}
          {replyTo && <ReplyQuote reply={replyTo} isSender={isSender} />}

          {/* Text */}
          {text && (
            <p className="text-sm font-normal"
              style={{ color: isSender ? 'var(--White, #FFFFFF)' : 'var(--Neautral-800, #3B403C)' }}>
              {text}
            </p>
          )}

          {/* Order card — unchanged */}
          {attachment?.type === 'order' && attachment.order && (
            <div
              className={`rounded-lg p-3 mt-2 cursor-pointer ${cardBgClass} ${cardColorClass} ${cardHoverBgClass}`}
              onClick={() => onViewDetails(attachment.order!)}
            >
              <p className="font-semibold">Order: #{attachment.order.id.substring(0, 6)}</p>
              <p className="text-sm">Status: {attachment.order.status}</p>
              <p className="text-sm font-bold mt-1">Total: ${attachment.order.total.toFixed(2)}</p>
              <button className="text-sm text-blue-600 font-semibold mt-2">View Details</button>
            </div>
          )}

          {/* Audio message */}
          {attachment?.type === 'audio' && attachment.url && (
            <AudioBubble
              url={attachment.url}
              durationSeconds={attachment.durationSeconds}
              isSender={isSender}
            />
          )}

          {/* Image */}
          {attachment?.type === 'image' && attachment.url && (
            <div className="mt-2">
              <img
                src={attachment.url}
                alt={attachment.name ?? 'image'}
                className="rounded-lg max-w-full h-auto cursor-pointer"
                onClick={() => window.open(attachment.url, '_blank')}
              />
            </div>
          )}

          {/* Document */}
          {attachment?.type === 'document' && (
            <div className="mt-2">
              <a
                href={attachment.url}
                target="_blank"
                rel="noopener noreferrer"
                className={`flex items-center gap-2 px-3 py-2 rounded-xl ${isSender ? 'bg-white/20 hover:bg-white/30' : 'bg-white hover:bg-gray-50'} transition-colors`}
              >
                <div className={`w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0 ${isSender ? 'bg-white/30' : 'bg-[#22972B]/10'}`}>
                  <FileText className={`w-4 h-4 ${isSender ? 'text-white' : 'text-[#22972B]'}`} />
                </div>
                <div className="min-w-0">
                  <p className={`text-xs font-semibold truncate max-w-[160px] ${isSender ? 'text-white' : 'text-gray-800'}`}>
                    {attachment.name ?? 'Document'}
                  </p>
                  <p className={`text-[10px] ${isSender ? 'text-white/60' : 'text-gray-400'}`}>Tap to open</p>
                </div>
              </a>
            </div>
          )}
        </div>

        {/* Footer row — unchanged */}
        <div className="flex justify-between items-center h-4 text-xs text-gray-500 mt-1">
          <div className="flex items-center">
            <span className="font-medium px-1" style={{ color: 'var(--Neautral-800, #3B403C)' }}>{sender.name}</span>
            <span className="border-l border-gray-300 px-1">{sender.role}</span>
          </div>
          <div className="flex items-center gap-1">
            <span>{timestamp}</span>
            {isSender && <StatusIcon status={status} />}
          </div>
        </div>
      </div>

      {isSender && (
        <img className="w-8 h-8 rounded-full z-10"
          src={sender.avatar || 'https://via.placeholder.com/32'}
          alt="My avatar" />
      )}
    </div>
  );
};