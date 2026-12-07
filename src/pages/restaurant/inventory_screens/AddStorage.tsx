import React, { useState, useRef } from 'react';
import { ArrowLeft, Plus, UploadCloud, X } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { supabase } from '../../../lib/supabase';
import { useBusiness } from '../../../lib/context/BusinessContext';

interface StorageFormData {
  name: string;
  image?: string;
  comment?: string;
}

interface AddStorageProps {
  /** When true: renders as a form panel without full-page chrome */
  embedded?: boolean;
  /** Called after successful save (embedded mode) */
  onSuccess?: () => void;
  /** Called when cancel is pressed (embedded mode) */
  onCancel?: () => void;
}

export default function AddStorage({ embedded = false, onSuccess, onCancel }: AddStorageProps) {
  const navigate        = useNavigate();
  const { t }           = useTranslation();
  const { activeBusiness } = useBusiness();
  const fileInputRef    = useRef<HTMLInputElement>(null);

  const [formData, setFormData] = useState<StorageFormData>({ name: '', comment: '', image: '' });
  const [loading,       setLoading]       = useState(false);
  const [error,         setError]         = useState<string | null>(null);
  const [success,       setSuccess]       = useState<string | null>(null);
  const [imageFile,     setImageFile]     = useState<File | null>(null);
  const [imagePreview,  setImagePreview]  = useState<string | null>(null);

  const handleImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setImageFile(file);
      const reader = new FileReader();
      reader.onloadend = () => { setImagePreview(reader.result as string); };
      reader.readAsDataURL(file);
    }
  };

  const handleSave = async () => {
    if (!formData.name) { setError(t('addStorage.errors.nameRequired')); return; }
    if (!activeBusiness) { setError(t('addStorage.errors.businessRequired')); return; }

    try {
      setLoading(true);
      setError(null);

      let imageUrl = formData.image;
      if (imageFile) {
        const { data, error: uploadError } = await supabase.storage
          .from('storage-area-images')
          .upload(`${activeBusiness.id}/${Date.now()}_${imageFile.name}`, imageFile);

        if (uploadError) throw new Error(t('addStorage.errors.imageUploadFailed', { message: uploadError.message }));

        const { data: publicUrlData } = supabase.storage
          .from('storage-area-images')
          .getPublicUrl(data.path);

        imageUrl = publicUrlData.publicUrl;
      }

      const { error: insertError } = await supabase
        .from('storage_areas')
        .insert({
          business_id: activeBusiness.id,
          name: formData.name,
          description: formData.comment || null,
          image: imageUrl,
        });

      if (insertError) {
        if (insertError.code === '23505') {
          setError(t('addStorage.errors.nameExists'));
        } else {
          setError(t('addStorage.errors.creationFailed', { message: insertError.message || t('addStorage.errors.unknownError') }));
        }
        return;
      }

      setSuccess(t('addStorage.success'));

      if (embedded && onSuccess) {
        setTimeout(() => onSuccess(), 1200);
      } else {
        setTimeout(() => navigate('/restaurant/inventory_screens/inventory-stock'), 1500);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : t('addStorage.errors.unexpected'));
    } finally {
      setLoading(false);
    }
  };

  const handleCancel = () => {
    if (embedded && onCancel) onCancel();
    else navigate(-1);
  };

  // ── Form body (shared between embedded and full-page) ───────────────────
  const formBody = (
    <div className="p-4 space-y-6" style={{ paddingBottom: embedded ? 100 : 128 }}>
      {error && (
        <div className="flex items-start gap-3 p-4 bg-red-50 border border-red-200 rounded-xl text-red-600">
          <span className="flex-1 text-[13px]">{error}</span>
          <button onClick={() => setError(null)}><X size={14} /></button>
        </div>
      )}
      {success && (
        <div className="p-4 bg-green-50 border border-green-200 rounded-xl text-green-600 text-[13px]">
          {success}
        </div>
      )}

      {/* Image upload */}
      <div
        className="relative border-2 border-dashed border-gray-300 rounded-xl p-6 text-center cursor-pointer hover:border-green-500 transition-colors"
        onClick={() => fileInputRef.current?.click()}
      >
        <input
          type="file"
          ref={fileInputRef}
          onChange={handleImageChange}
          className="hidden"
          accept="image/*"
        />
        {imagePreview ? (
          <img src={imagePreview} alt="Storage Area Preview" className="mx-auto h-28 rounded-lg object-cover" />
        ) : (
          <>
            <UploadCloud className="mx-auto h-10 w-10 text-gray-400" />
            <p className="mt-2 text-sm text-gray-600">{t('addStorage.uploadImage')}</p>
          </>
        )}
      </div>

      {/* Name */}
      <div>
        <label className="block text-[14px] font-medium text-[#111827] mb-2">
          {t('addStorage.nameLabel')}
        </label>
        <input
          type="text"
          placeholder={t('addStorage.namePlaceholder')}
          className="w-full h-14 px-4 rounded-xl border border-[#586159] focus:ring-2 focus:ring-green-500 focus:border-transparent text-[15px] outline-none"
          value={formData.name}
          onChange={e => setFormData({ ...formData, name: e.target.value })}
        />
      </div>

      {/* Comment */}
      <div>
        <label className="block text-[14px] font-medium text-[#111827] mb-2">
          {t('addStorage.commentLabel')}
        </label>
        <textarea
          placeholder={t('addStorage.commentPlaceholder')}
          className="w-full h-28 px-4 py-3 rounded-xl border border-[#586159] focus:ring-2 focus:ring-green-500 focus:border-transparent resize-none text-[14px] outline-none"
          value={formData.comment}
          onChange={e => setFormData({ ...formData, comment: e.target.value })}
        />
      </div>

      {/* Add items shortcut */}
      <button className="w-full h-14 border-2 border-[#22C55E] rounded-full text-[#22C55E] font-medium flex items-center justify-center gap-2 hover:bg-green-50 transition-colors">
        <Plus className="w-5 h-5" />
        {t('addStorage.addItemsButton')}
      </button>
    </div>
  );

  // ── EMBEDDED MODE ────────────────────────────────────────────────────────
  if (embedded) {
    return (
      <div style={{ position: 'relative', minHeight: '100%' }}>
        {formBody}

        {/* Sticky footer */}
        <div style={{
          position: 'sticky', bottom: 0,
          background: '#fff',
          borderTop: '1px solid #E5E7EB',
          padding: '12px 16px',
          display: 'flex', gap: 12,
        }}>
          <button
            onClick={handleCancel}
            style={{ flex: 1, height: 48, borderRadius: 12, border: '1.5px solid #E5E7EB', background: '#fff', color: '#374151', fontWeight: 600, fontSize: 14, cursor: 'pointer' }}
          >
            {t('addStorage.cancelButton')}
          </button>
          <button
            onClick={handleSave}
            disabled={!formData.name || loading}
            style={{
              flex: 2, height: 48, borderRadius: 12, border: 'none',
              background: !formData.name || loading ? '#D1D5DB' : '#22C55E',
              color: '#fff', fontWeight: 700, fontSize: 14,
              cursor: !formData.name || loading ? 'not-allowed' : 'pointer',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
            }}
          >
            {loading
              ? <div style={{ width: 20, height: 20, border: '2px solid #fff', borderTopColor: 'transparent', borderRadius: '50%', animation: 'spin 1s linear infinite' }} />
              : t('addStorage.saveButton')
            }
          </button>
        </div>
        <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
      </div>
    );
  }

  // ── FULL-PAGE MODE ────────────────────────────────────────────────────────
  return (
    <div className="min-h-screen bg-white">
      <header className="sticky top-0 z-10 bg-white px-4 py-3 flex items-center justify-between border-b border-[#E5E7EB]">
        <div className="flex items-center gap-4">
          <button onClick={handleCancel} className="text-[#111827]">
            <ArrowLeft className="w-6 h-6" />
          </button>
          <h1 className="text-[20px] leading-[28px] font-medium text-[#111827]">{t('addStorage.title')}</h1>
        </div>
      </header>

      {formBody}

      <div className="fixed bottom-0 left-0 right-0 p-4 bg-white border-t border-[#E5E7EB] flex gap-4">
        <button onClick={handleCancel} className="flex-1 h-[52px] font-medium text-[#374151]">
          {t('addStorage.cancelButton')}
        </button>
        <button
          onClick={handleSave}
          disabled={!formData.name || loading}
          className="flex-1 h-[52px] bg-[#22C55E] text-white rounded-[14px] font-medium disabled:bg-gray-300 disabled:cursor-not-allowed flex items-center justify-center"
        >
          {loading
            ? <div className="w-6 h-6 border-2 border-white border-t-transparent rounded-full animate-spin" />
            : t('addStorage.saveButton')
          }
        </button>
      </div>
    </div>
  );
}