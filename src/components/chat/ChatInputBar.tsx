/**
 * components/chat/ChatInputBar.tsx
 * Rich input bar — drop-in replacement for the plain input in both chat screens.
 *
 * Features added (zero design changes to existing elements):
 *   • Attachment menu  (📷 photo, 📄 document) — tap the + button
 *   • Hold-to-record   (🎤) — renders mic while text is empty, send when text present
 *   • Reply preview    — shown above the bar when replyTo is set
 *   • Upload spinner   — disables input while uploading
 *
 * Props:
 *   value / onChange / onSend          — existing text input contract
 *   onMediaReady(result)               — called after upload; caller inserts the message
 *   replyTo / onClearReply             — reply state from useChatInput
 *   uploading / recording              — state from useChatInput
 *   onStartRecording / onStopRecording — hold-to-record callbacks
 *   onPickPhoto / onPickDocument       — media picker callbacks
 *   disabled                           — existing send-disabled state
 */

import { useState, useRef } from 'react';
import {
  Send, Mic, Square, Image, FileText, X, Plus, Reply,
} from 'lucide-react';
import { MediaUploadResult, ReplyTarget } from '../../lib/hooks/useChatInput';

interface Props {
  value:             string;
  onChange:          (v: string) => void;
  onSend:            () => void;
  onMediaReady:      (r: MediaUploadResult) => void;
  replyTo?:          ReplyTarget | null;
  onClearReply?:     () => void;
  uploading?:        boolean;
  recording?:        boolean;
  onStartRecording?: () => void;
  onStopRecording?:  () => Promise<MediaUploadResult>;
  onCancelRecording?:() => void;
  onPickPhoto?:      () => Promise<MediaUploadResult>;
  onPickDocument?:   () => Promise<MediaUploadResult>;
  disabled?:         boolean;
  placeholder?:      string;
  /** Pass extra className for the outer wrapper if needed */
  className?:        string;
}

export default function ChatInputBar({
  value, onChange, onSend, onMediaReady,
  replyTo, onClearReply,
  uploading = false, recording = false,
  onStartRecording, onStopRecording, onCancelRecording,
  onPickPhoto, onPickDocument,
  disabled = false,
  placeholder = 'Type message..',
  className = '',
}: Props) {

  const [menuOpen, setMenuOpen]       = useState(false);
  const [micError, setMicError]       = useState<string | null>(null);
  const holdTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const busy = disabled || uploading;

  // ── Audio hold-to-record ──────────────────────────────────────────────────
  const handleMicDown = async () => {
    if (!onStartRecording) return;
    holdTimerRef.current = setTimeout(async () => {
      try { await onStartRecording(); setMicError(null); }
      catch (e: any) { setMicError(e.message); }
    }, 200); // slight delay avoids accidental taps
  };

  const handleMicUp = async () => {
    if (holdTimerRef.current) { clearTimeout(holdTimerRef.current); holdTimerRef.current = null; }
    if (!recording || !onStopRecording) return;
    try {
      const result = await onStopRecording();
      onMediaReady(result);
    } catch (e: any) { setMicError(e.message); }
  };

  // ── Attachment menu actions ───────────────────────────────────────────────
  const handlePhoto = async () => {
    setMenuOpen(false);
    if (!onPickPhoto) return;
    try { onMediaReady(await onPickPhoto()); }
    catch { /* user cancelled */ }
  };

  const handleDocument = async () => {
    setMenuOpen(false);
    if (!onPickDocument) return;
    try { onMediaReady(await onPickDocument()); }
    catch { /* user cancelled */ }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); onSend(); }
  };

  const showMic  = !value.trim() && !recording;
  const showStop = recording;
  const showSend = !!value.trim() && !recording;

  return (
    <div className={`flex-shrink-0 bg-white border-t border-gray-100 ${className}`}>

      {/* ── Reply preview bar ── */}
      {replyTo && (
        <div className="flex items-center gap-2 px-4 py-2 bg-gray-50 border-b border-gray-100">
          <Reply className="w-4 h-4 text-[#22972B] flex-shrink-0" />
          <div className="flex-1 min-w-0">
            <p className="text-xs font-semibold text-[#22972B] truncate">{replyTo.senderName}</p>
            <p className="text-xs text-gray-400 truncate">
              {replyTo.messageType === 'audio'    ? '🎤 Voice message'
               : replyTo.messageType === 'image'  ? '📷 Photo'
               : replyTo.messageType === 'document' ? '📄 Document'
               : replyTo.text ?? ''}
            </p>
          </div>
          <button onClick={onClearReply} className="p-1 rounded-full hover:bg-gray-200 transition-colors">
            <X className="w-4 h-4 text-gray-400" />
          </button>
        </div>
      )}

      {/* ── Mic error toast ── */}
      {micError && (
        <div className="px-4 py-1.5 bg-red-50 border-b border-red-100">
          <p className="text-xs text-red-500">{micError}</p>
        </div>
      )}

      {/* ── Recording indicator ── */}
      {recording && (
        <div className="flex items-center gap-2 px-4 py-2 bg-red-50 border-b border-red-100">
          <span className="w-2 h-2 rounded-full bg-red-500 animate-pulse" />
          <p className="text-xs text-red-600 font-medium flex-1">Recording… release to send</p>
          <button onClick={onCancelRecording} className="text-xs text-gray-400 hover:text-gray-600 underline">
            Cancel
          </button>
        </div>
      )}

      {/* ── Main input row ── */}
      <div className="flex items-center gap-2.5 px-3 py-2.5 md:px-4">

        {/* Attachment menu trigger */}
        <div className="relative">
          <button
            onClick={() => setMenuOpen(o => !o)}
            disabled={busy}
            className="w-10 h-10 flex-shrink-0 rounded-full bg-gray-100 flex items-center justify-center hover:bg-gray-200 active:bg-gray-300 transition-colors disabled:opacity-40"
            aria-label="Attach"
          >
            <Plus className="w-5 h-5 text-gray-600" />
          </button>

          {/* Popover */}
          {menuOpen && (
            <>
              {/* backdrop */}
              <div className="fixed inset-0 z-10" onClick={() => setMenuOpen(false)} />
              <div className="absolute bottom-12 left-0 z-20 bg-white rounded-2xl shadow-xl border border-gray-100 overflow-hidden w-44">
                <button
                  onClick={handlePhoto}
                  className="w-full flex items-center gap-3 px-4 py-3 hover:bg-gray-50 text-sm text-gray-700 font-medium transition-colors"
                >
                  <Image className="w-4 h-4 text-[#22972B]" /> Photo
                </button>
                <div className="h-px bg-gray-100" />
                <button
                  onClick={handleDocument}
                  className="w-full flex items-center gap-3 px-4 py-3 hover:bg-gray-50 text-sm text-gray-700 font-medium transition-colors"
                >
                  <FileText className="w-4 h-4 text-blue-500" /> Document
                </button>
              </div>
            </>
          )}
        </div>

        {/* Text input */}
        <input
          type="text"
          value={value}
          onChange={e => onChange(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder={recording ? 'Recording…' : uploading ? 'Uploading…' : placeholder}
          disabled={busy || recording}
          className="flex-1 bg-gray-100 rounded-full px-4 py-2.5 text-sm text-gray-900 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-green-200 transition-shadow disabled:opacity-60"
        />

        {/* Right action: mic (hold) | stop | send */}
        {showStop && (
          <button
            onPointerUp={handleMicUp}
            className="w-10 h-10 flex-shrink-0 rounded-full bg-red-500 flex items-center justify-center hover:bg-red-600 transition-colors shadow-sm"
            aria-label="Stop recording"
          >
            <Square className="w-4 h-4 text-white fill-white" />
          </button>
        )}

        {showMic && (
          <button
            onPointerDown={handleMicDown}
            onPointerUp={handleMicUp}
            onPointerLeave={handleMicUp}
            disabled={busy}
            className="w-10 h-10 flex-shrink-0 rounded-full bg-[#22972B] flex items-center justify-center hover:bg-green-700 active:bg-green-800 transition-colors shadow-sm disabled:opacity-40"
            aria-label="Hold to record"
          >
            <Mic className="w-[18px] h-[18px] text-white" />
          </button>
        )}

        {showSend && (
          <button
            onClick={onSend}
            disabled={busy}
            className="w-10 h-10 flex-shrink-0 flex items-center justify-center hover:opacity-80 active:scale-95 transition-all disabled:opacity-30"
            aria-label="Send"
          >
            {uploading
              ? <div className="w-5 h-5 border-2 border-[#22972B] border-t-transparent rounded-full animate-spin" />
              : <svg viewBox="0 0 24 24" className="w-7 h-7 text-[#22972B]" fill="currentColor">
                  <path d="M2.01 21L23 12 2.01 3 2 10l15 2-15 2z" />
                </svg>}
          </button>
        )}
      </div>
    </div>
  );
}