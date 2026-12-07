import React, { useState, useEffect } from 'react';
import { ArrowLeft, Save } from 'lucide-react';
import { useNavigate, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { supabase } from '../../../lib/supabase';
import { WhatsAppService } from '../../../lib/services/whatsapp';
import { useBusiness } from '../../../lib/context/BusinessContext';

interface TemplateFormData {
  orderTemplate: string;
  autoSend: boolean;
  preferredLanguage: string;
  useInteractiveButtons: boolean;
}

export default function WhatsAppTemplates() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { supplierId } = useParams();
  const { activeBusiness } = useBusiness();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [supplier, setSupplier] = useState<any>(null);
  const [formData, setFormData] = useState<TemplateFormData>({
    orderTemplate: '',
    autoSend: true,
    preferredLanguage: 'en',
    useInteractiveButtons: true
  });

  const getDefaultTemplate = () => {
    return t('whatsAppTemplates.defaultTemplate.content', {
      subtotal: '{subtotal}',
      vat: '{vat}',
      total: '{total}',
      note: '{note}',
      items: '{items}',
      business_name: '{business_name}',
      delivery_date: '{delivery_date}',
      delivery_time: '{delivery_time}'
    });
  };
  
  useEffect(() => {
    const fetchData = async () => {
      if (!activeBusiness || !supplierId) return;

      try {
        const { data: supplierData, error: supplierError } = await supabase
          .from('suppliers')
          .select('*')
          .eq('id', supplierId)
          .single();

        if (supplierError) throw supplierError;
        setSupplier(supplierData);

        const preferences = await WhatsAppService.getSupplierPreferences(activeBusiness.id, supplierId);
        
        if (preferences) {
          setFormData({
            orderTemplate: preferences.order_template || getDefaultTemplate(),
            autoSend: preferences.auto_send !== undefined ? preferences.auto_send : true,
            preferredLanguage: preferences.preferred_language || 'en',
            useInteractiveButtons: preferences.use_interactive_buttons !== undefined ? preferences.use_interactive_buttons : true
          });
        } else {
          setFormData(prev => ({ ...prev, orderTemplate: getDefaultTemplate() }));
        }
      } catch (error) {
        console.error(t('whatsAppTemplates.error.fetchFailed'), error);
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, [supplierId, t, activeBusiness]);

  const handleSave = async () => {
    if (!activeBusiness || !supplierId) return;

    try {
      setSaving(true);
      await WhatsAppService.saveSupplierPreferences(
        activeBusiness.id,
        supplierId,
        {
          whatsapp_phone: supplier.contact_phone,
          preferred_language: formData.preferredLanguage,
          order_template: formData.orderTemplate,
          auto_send: formData.autoSend,
          use_interactive_buttons: formData.useInteractiveButtons
        }
      );
      navigate(`/restaurant/chat_screens/supplier/${supplierId}`);
    } catch (error) {
      console.error(t('whatsAppTemplates.error.saveFailed'), error);
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-white flex items-center justify-center">
        <div className="w-8 h-8 border-4 border-green-500 border-t-transparent rounded-full animate-spin"></div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-white">
      <header className="sticky top-0 z-10 bg-white px-4 py-3 flex items-center justify-between border-b border-[#E5E7EB]">
        <div className="flex items-center gap-4">
          <button onClick={() => navigate(-1)} className="text-[#111827]"><ArrowLeft className="w-6 h-6" /></button>
          <h1 className="text-[20px] leading-[28px] font-medium text-[#111827]">{t('whatsAppTemplates.title')}</h1>
        </div>
        <button onClick={handleSave} disabled={saving} className="text-[#22C55E]"><Save className="w-6 h-6" /></button>
      </header>

      <div className="p-4 space-y-6">
        <div className="bg-[#F0FDF4] p-4 rounded-lg">
          <h2 className="text-[16px] leading-5 font-medium text-[#166534] mb-2">{t('whatsAppTemplates.integrationTitle')}</h2>
          <p className="text-[14px] leading-5 text-[#166534]">{t('whatsAppTemplates.integrationDescription', { supplierName: supplier?.name })}</p>
        </div>

        <div>
          <label className="block text-[14px] leading-5 font-medium text-[#111827] mb-2">{t('whatsAppTemplates.orderTemplate.label')}</label>
          <p className="text-[12px] leading-4 text-[#6B7280] mb-2">{t('whatsAppTemplates.orderTemplate.description')}</p>
          <textarea
            value={formData.orderTemplate}
            onChange={(e) => setFormData({ ...formData, orderTemplate: e.target.value })}
            className="w-full h-64 px-4 py-3 rounded-lg border border-[#D1D5DB] focus:ring-2 focus:ring-green-500 focus:border-transparent"
            placeholder={t('whatsAppTemplates.orderTemplate.placeholder')}
          />
          <div className="mt-2 text-[12px] leading-4 text-[#6B7280]">
            <p>{t('whatsAppTemplates.variables.title')}:</p>
            <ul className="list-disc pl-5 mt-1">
              <li>{'{business_name}'} - {t('whatsAppTemplates.variables.businessName')}</li>
              <li>{'{delivery_date}'} - {t('whatsAppTemplates.variables.deliveryDate')}</li>
              <li>{'{delivery_time}'} - {t('whatsAppTemplates.variables.deliveryTime')}</li>
              <li>{'{items}'} - {t('whatsAppTemplates.variables.items')}</li>
              <li>{'{subtotal}'} - {t('whatsAppTemplates.variables.subtotal')}</li>
              <li>{'{vat}'} - {t('whatsAppTemplates.variables.vat')}</li>
              <li>{'{total}'} - {t('whatsAppTemplates.variables.total')}</li>
              <li>{'{note}'} - {t('whatsAppTemplates.variables.note')}</li>
            </ul>
          </div>
        </div>

        <div>
          <label className="block text-[14px] leading-5 font-medium text-[#111827] mb-2">{t('whatsAppTemplates.language.label')}</label>
          <select
            value={formData.preferredLanguage}
            onChange={(e) => setFormData({ ...formData, preferredLanguage: e.target.value })}
            className="w-full h-14 px-4 rounded-lg border border-[#D1D5DB] focus:ring-2 focus:ring-green-500 focus:border-transparent"
          >
            <option value="en">{t('languages.en')}</option>
            <option value="ar">{t('languages.ar')}</option>
            <option value="fr">{t('languages.fr')}</option>
            <option value="es">{t('languages.es')}</option>
          </select>
        </div>

        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-[14px] leading-5 font-medium text-[#111827]">{t('whatsAppTemplates.autoSend.label')}</h3>
            <p className="text-[12px] leading-4 text-[#6B7280]">{t('whatsAppTemplates.autoSend.description')}</p>
          </div>
          <label className="relative inline-flex items-center cursor-pointer">
            <input type="checkbox" checked={formData.autoSend} onChange={(e) => setFormData({ ...formData, autoSend: e.target.checked })} className="sr-only peer" />
            <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-green-300 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-green-600"></div>
          </label>
        </div>

        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-[14px] leading-5 font-medium text-[#111827]">{t('whatsAppTemplates.interactiveButtons.label')}</h3>
            <p className="text-[12px] leading-4 text-[#6B7280]">{t('whatsAppTemplates.interactiveButtons.description')}</p>
          </div>
          <label className="relative inline-flex items-center cursor-pointer">
            <input type="checkbox" checked={formData.useInteractiveButtons} onChange={(e) => setFormData({ ...formData, useInteractiveButtons: e.target.checked })} className="sr-only peer" />
            <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-green-300 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-green-600"></div>
          </label>
        </div>

        <div className="pt-4">
          <button
            onClick={handleSave}
            disabled={saving}
            className="w-full h-[52px] bg-[#22C55E] text-white rounded-[14px] font-medium disabled:bg-gray-300 disabled:cursor-not-allowed flex items-center justify-center"
          >
            {saving ? <div className="w-6 h-6 border-2 border-white border-t-transparent rounded-full animate-spin" /> : t('whatsAppTemplates.saveButton')}
          </button>
        </div>
      </div>
    </div>
  );
}
