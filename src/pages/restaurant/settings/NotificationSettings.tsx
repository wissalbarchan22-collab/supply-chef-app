import { useState } from 'react';
import { ArrowLeft } from 'lucide-react';
import { useNavigate } from 'react-router-dom';

interface NotificationSettings {
  enableAll: boolean;
  ordersUpdates: {
    sms: boolean;
    email: boolean;
    push: boolean;
  };
  inventoryAlerts: {
    sms: boolean;
    email: boolean;
    push: boolean;
  };
  stockCountReminders: boolean;
  teamMemberInvites: boolean;
  supplierNotifications: {
    sms: boolean;
    email: boolean;
    push: boolean;
  };
}

export default function NotificationSettings() {
  const navigate = useNavigate();
  const [settings, setSettings] = useState<NotificationSettings>({
    enableAll: true,
    ordersUpdates: {
      sms: true,
      email: true,
      push: true
    },
    inventoryAlerts: {
      sms: true,
      email: true,
      push: true
    },
    stockCountReminders: true,
    teamMemberInvites: true,
    supplierNotifications: {
      sms: true,
      email: true,
      push: true
    }
  });

  const handleToggle = (section: keyof NotificationSettings, subsection?: string) => {
    if (subsection) {
      setSettings(prev => ({
        ...prev,
        [section]: {
          ...prev[section as keyof typeof prev],
          [subsection]: !prev[section as keyof typeof prev][subsection as keyof typeof prev[typeof section]]
        }
      }));
    } else {
      setSettings(prev => ({
        ...prev,
        [section]: !prev[section]
      }));
    }
  };

  return (
    <div className="min-h-screen bg-[#F6F7F6]">
      {/* Header */}
      <div className="h-16 bg-white px-4 flex items-center gap-3 shadow-[0px_-1px_12px_0px_#63686326]">
        <button onClick={() => navigate(-1)} className="text-[#181B18]">
          <ArrowLeft className="w-6 h-6" />
        </button>
        <h1 className="font-switzer text-[20px] leading-[28px] font-medium text-[#181B18]">
          Notification settings
        </h1>
      </div>

      <div className="p-4 space-y-6">
        {/* Enable All Notifications */}
        <div className="bg-white rounded-lg p-4">
          <div className="flex items-start justify-between">
            <div>
              <h2 className="font-switzer text-[14px] leading-[17.5px] font-semibold text-[#3B403C]">
                Enable all your push notification
              </h2>
              <p className="font-switzer text-[12px] leading-[15px] text-[#586159]">
                Turn it on to receive notifications from SupplyChef
              </p>
            </div>
            <label className="relative inline-flex items-center cursor-pointer">
              <input
                type="checkbox"
                checked={settings.enableAll}
                onChange={() => handleToggle('enableAll')}
                className="sr-only peer"
              />
              <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-green-300 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-[#22C55E]"></div>
            </label>
          </div>
        </div>

        {/* Orders Updates */}
        <div>
          <h2 className="font-switzer text-[22px] leading-[25px] font-medium text-[#181B18] mb-2">
            Orders updates
          </h2>
          <p className="font-switzer text-[14px] leading-[17.5px] text-[#586159] mb-4">
            Get notified about your orders status to track any changes in your orders.
          </p>
          <div className="bg-white rounded-lg">
            {['SMS', 'Emails', 'Push notification'].map((type, index) => (
              <div
                key={type}
                className={`h-16 flex items-center justify-between px-4 ${
                  index !== 2 ? 'border-b border-[#EBEDEC]' : ''
                }`}
              >
                <span className="font-switzer text-[16px] leading-5 font-medium text-[#3B403C]">
                  {type}
                </span>
                <label className="relative inline-flex items-center cursor-pointer">
                  <input
                    type="checkbox"
                    checked={settings.ordersUpdates[type.toLowerCase().replace(' ', '') as keyof typeof settings.ordersUpdates]}
                    onChange={() => handleToggle('ordersUpdates', type.toLowerCase().replace(' ', ''))}
                    className="sr-only peer"
                  />
                  <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-green-300 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-[#22C55E]"></div>
                </label>
              </div>
            ))}
          </div>
        </div>

        {/* Inventory Alerts */}
        <div>
          <h2 className="font-switzer text-[22px] leading-[25px] font-medium text-[#181B18] mb-2">
            Inventory Alerts
          </h2>
          <p className="font-switzer text-[14px] leading-[17.5px] text-[#586159] mb-4">
            Receive updates when stock is low, wastage is logged, or when inventory actions are needed.
          </p>
          <div className="bg-white rounded-lg">
            {['SMS', 'Emails', 'Push notification'].map((type, index) => (
              <div
                key={type}
                className={`h-16 flex items-center justify-between px-4 ${
                  index !== 2 ? 'border-b border-[#EBEDEC]' : ''
                }`}
              >
                <span className="font-switzer text-[16px] leading-5 font-medium text-[#3B403C]">
                  {type}
                </span>
                <label className="relative inline-flex items-center cursor-pointer">
                  <input
                    type="checkbox"
                    checked={settings.inventoryAlerts[type.toLowerCase().replace(' ', '') as keyof typeof settings.inventoryAlerts]}
                    onChange={() => handleToggle('inventoryAlerts', type.toLowerCase().replace(' ', ''))}
                    className="sr-only peer"
                  />
                  <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-green-300 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-[#22C55E]"></div>
                </label>
              </div>
            ))}
          </div>
        </div>

        {/* Stock Count Reminders */}
        <div className="bg-white rounded-lg p-4">
          <div className="flex items-start justify-between">
            <div>
              <h2 className="font-switzer text-[16px] leading-5 font-medium text-[#3B403C]">
                Stock count reminders
              </h2>
              <p className="font-switzer text-[14px] leading-[17.5px] text-[#586159]">
                Receive scheduled reminders to perform stock counts on specific days.
              </p>
            </div>
            <label className="relative inline-flex items-center cursor-pointer">
              <input
                type="checkbox"
                checked={settings.stockCountReminders}
                onChange={() => handleToggle('stockCountReminders')}
                className="sr-only peer"
              />
              <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-green-300 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-[#22C55E]"></div>
            </label>
          </div>
        </div>

        {/* Team Member Invites */}
        <div className="bg-white rounded-lg p-4">
          <div className="flex items-start justify-between">
            <div>
              <h2 className="font-switzer text-[16px] leading-5 font-medium text-[#3B403C]">
                Team member invites
              </h2>
              <p className="font-switzer text-[14px] leading-[17.5px] text-[#586159]">
                Get notified when new members join your team or when invitations are sent.
              </p>
            </div>
            <label className="relative inline-flex items-center cursor-pointer">
              <input
                type="checkbox"
                checked={settings.teamMemberInvites}
                onChange={() => handleToggle('teamMemberInvites')}
                className="sr-only peer"
              />
              <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-green-300 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-[#22C55E]"></div>
            </label>
          </div>
        </div>

        {/* Supplier Notifications */}
        <div>
          <h2 className="font-switzer text-[22px] leading-[25px] font-medium text-[#181B18] mb-2">
            Supplier Notifications
          </h2>
          <p className="font-switzer text-[14px] leading-[17.5px] text-[#586159] mb-4">
            Stay informed about supplier promotions, delivery schedules, and updates on new products.
          </p>
          <div className="bg-white rounded-lg">
            {['SMS', 'Emails', 'Push notification'].map((type, index) => (
              <div
                key={type}
                className={`h-16 flex items-center justify-between px-4 ${
                  index !== 2 ? 'border-b border-[#EBEDEC]' : ''
                }`}
              >
                <span className="font-switzer text-[16px] leading-5 font-medium text-[#3B403C]">
                  {type}
                </span>
                <label className="relative inline-flex items-center cursor-pointer">
                  <input
                    type="checkbox"
                    checked={settings.supplierNotifications[type.toLowerCase().replace(' ', '') as keyof typeof settings.supplierNotifications]}
                    onChange={() => handleToggle('supplierNotifications', type.toLowerCase().replace(' ', ''))}
                    className="sr-only peer"
                  />
                  <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-green-300 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-[#22C55E]"></div>
                </label>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}