/**
 * lib/hooks/useChatInput.ts
 * Shared hook for rich chat input:
 *   - Audio recording (hold-to-record via MediaRecorder)
 *   - Photo / document file picking + Supabase Storage upload
 *   - Reply-to state
 *
 * Used by SupplierChat.tsx and ChatScreen.tsx
 */

import { useRef, useState, useCallback } from 'react';
import { supabase } from '../supabase';

// ─── Types ────────────────────────────────────────────────────────────────────

export interface ReplyTarget {
  id: string;
  senderName: string;
  text?: string;
  messageType?: string;
}

export interface MediaUploadResult {
  url: string;
  type: 'image' | 'audio' | 'document';
  fileName?: string;
  durationSeconds?: number;
}

// ─── Upload helper ────────────────────────────────────────────────────────────

async function uploadToStorage(
  bucket: string,
  path: string,
  file: Blob,
  contentType: string,
): Promise<string> {
  const { data, error } = await supabase.storage
    .from(bucket)
    .upload(path, file, { contentType, upsert: false });
  if (error) throw new Error(error.message);
  const { data: pub } = supabase.storage.from(bucket).getPublicUrl(data.path);
  return pub.publicUrl;
}

// ─── Hook ─────────────────────────────────────────────────────────────────────

export function useChatInput(businessId: string) {

  // ── Reply state ───────────────────────────────────────────────────────────
  const [replyTo, setReplyTo]   = useState<ReplyTarget | null>(null);
  const clearReply              = () => setReplyTo(null);

  // ── Upload state ──────────────────────────────────────────────────────────
  const [uploading, setUploading] = useState(false);

  // ── Audio recording ───────────────────────────────────────────────────────
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef   = useRef<Blob[]>([]);
  const recordStartRef   = useRef<number>(0);
  const [recording, setRecording] = useState(false);

  const startRecording = useCallback(async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mr = new MediaRecorder(stream, { mimeType: 'audio/webm;codecs=opus' });
      audioChunksRef.current = [];
      mr.ondataavailable = e => { if (e.data.size > 0) audioChunksRef.current.push(e.data); };
      mr.start(100);
      mediaRecorderRef.current = mr;
      recordStartRef.current = Date.now();
      setRecording(true);
    } catch {
      throw new Error('Microphone access denied.');
    }
  }, []);

  const stopRecording = useCallback((): Promise<MediaUploadResult> => {
    return new Promise((resolve, reject) => {
      const mr = mediaRecorderRef.current;
      if (!mr) return reject(new Error('Not recording'));
      const durationSeconds = Math.round((Date.now() - recordStartRef.current) / 1000);

      mr.onstop = async () => {
        try {
          setUploading(true);
          const blob = new Blob(audioChunksRef.current, { type: 'audio/webm' });
          const path = `${businessId}/${Date.now()}.webm`;
          const url  = await uploadToStorage('chat-audio', path, blob, 'audio/webm');
          resolve({ url, type: 'audio', durationSeconds });
        } catch (e: any) {
          reject(e);
        } finally {
          setUploading(false);
          setRecording(false);
          mr.stream.getTracks().forEach(t => t.stop());
        }
      };
      mr.stop();
    });
  }, [businessId]);

  const cancelRecording = useCallback(() => {
    const mr = mediaRecorderRef.current;
    if (!mr) return;
    mr.onstop = null;
    mr.stop();
    mr.stream.getTracks().forEach(t => t.stop());
    audioChunksRef.current = [];
    setRecording(false);
  }, []);

  // ── Photo picker ──────────────────────────────────────────────────────────
  const pickPhoto = useCallback((): Promise<MediaUploadResult> => {
    return new Promise((resolve, reject) => {
      const input = document.createElement('input');
      input.type   = 'file';
      input.accept = 'image/*';
      input.onchange = async () => {
        const file = input.files?.[0];
        if (!file) return reject(new Error('No file selected'));
        try {
          setUploading(true);
          const ext  = file.name.split('.').pop() ?? 'jpg';
          const path = `${businessId}/${Date.now()}.${ext}`;
          const url  = await uploadToStorage('chat-media', path, file, file.type);
          resolve({ url, type: 'image', fileName: file.name });
        } catch (e: any) { reject(e); }
        finally { setUploading(false); }
      };
      input.click();
    });
  }, [businessId]);

  // ── Document picker ───────────────────────────────────────────────────────
  const pickDocument = useCallback((): Promise<MediaUploadResult> => {
    return new Promise((resolve, reject) => {
      const input = document.createElement('input');
      input.type   = 'file';
      input.accept = '.pdf,.doc,.docx,.xls,.xlsx,.csv,.txt';
      input.onchange = async () => {
        const file = input.files?.[0];
        if (!file) return reject(new Error('No file selected'));
        try {
          setUploading(true);
          const path = `${businessId}/${Date.now()}_${file.name}`;
          const url  = await uploadToStorage('chat-documents', path, file, file.type);
          resolve({ url, type: 'document', fileName: file.name });
        } catch (e: any) { reject(e); }
        finally { setUploading(false); }
      };
      input.click();
    });
  }, [businessId]);

  return {
    // reply
    replyTo, setReplyTo, clearReply,
    // audio
    recording, startRecording, stopRecording, cancelRecording,
    // media
    uploading, pickPhoto, pickDocument,
  };
}