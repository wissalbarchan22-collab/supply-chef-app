import { useState } from 'react';
import { ArrowLeft } from 'lucide-react';
import { useNavigate } from 'react-router-dom';

interface NotificationSetting {
  id: string;
  title: string;
  description: string;
  enabled: boolean;
}

export default function NotificationSettings() {
  const navigate = useNavigate();
  const [enableAllNotifications, setEnableAllNotifications] = useState(true);
  const [notificationSettings, setNotificationSettings] = useState<NotificationSetting[]>([
    {
      id: 'sms',
      title: 'SMS',
      description: '',
      enabled: true
    },
    {
      id: 'emails',
      title: 'Emails',
      description: '',
      enabled: true
    },
    {
      id: 'push',
      title: 'Push notification',
      description: '',
      enabled: true
    },
    {
      id: 'campaign',
      title: 'Campaign updates',
      description: 'Track the engagement and performance of your campaigns and get updates when a customer interacts with your campaign',
      enabled: true
    },
    {
      id: 'chat',
      title: 'Chat messages',
      description: 'Receive notifications for incoming messages from customers and Get reminders to respond to pending messages',
      enabled: true
    },
    {
      id: 'customers',
      title: 'Customers invites',
      description: 'Get notified when Customers you invites registred on or when invitations are sent.',
      enabled: true
    },
    {
      id: 'team',
      title: 'Team member invites',
      description: 'Get notified when new members join your team or when invitations are sent.',
      enabled: true
    }
  ]);

  const toggleNotification = (id: string) => {
    setNotificationSettings(
      notificationSettings.map(setting =>
        setting.id === id ? { ...setting, enabled: !setting.enabled } : setting
      )
    );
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
        <div className="bg-white rounded-xl p-4">
          <div className="flex items-start justify-between">
            <div className="flex-1">
              <h2 className="font-switzer text-[16px] leading-[19px] font-semibold text-[#181B18] mb-1">
                Enable all your push notification
              </h2>
              <p className="font-switzer text-[14px] leading-[18px] text-[#586159]">
                Turn it on to receive notifications from SupplyChef
              </p>
            </div>
            <label className="relative inline-flex items-center cursor-pointer flex-shrink-0 ml-4">
              <input
                type="checkbox"
                checked={enableAllNotifications}
                onChange={(e) => setEnableAllNotifications(e.target.checked)}
                className="sr-only peer"
              />
              <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-[#22C55E]"></div>
            </label>
          </div>
        </div>

        {/* Orders Updates */}
        <div>
          <h2 className="font-switzer text-[22px] leading-[25px] font-medium text-[#181B18] mb-1">
            Orders updates
          </h2>
          <p className="font-switzer text-[14px] leading-[18px] text-[#586159] mb-4">
            Get notified about your orders from your customers and check any updates in your orders.
          </p>
          <div className="bg-white rounded-xl overflow-hidden">
            {notificationSettings.slice(0, 3).map((setting, index) => (
              <div
                key={setting.id}
                className={`h-16 flex items-center justify-between px-4 ${
                  index !== 2 ? 'border-b border-[#EBEDEC]' : ''
                }`}
              >
                <span className="font-switzer text-[16px] leading-5 font-medium text-[#3B403C]">
                  {setting.title}
                </span>
                <label className="relative inline-flex items-center cursor-pointer">
                  <input
                    type="checkbox"
                    checked={setting.enabled}
                    onChange={() => toggleNotification(setting.id)}
                    className="sr-only peer"
                  />
                  <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-[#22C55E]"></div>
                </label>
              </div>
            ))}
          </div>
        </div>

        {/* Campaign updates */}
        <div className="bg-white rounded-xl p-4">
          <div className="flex items-start justify-between">
            <div className="flex-1">
              <h2 className="font-switzer text-[16px] leading-[19px] font-semibold text-[#181B18] mb-1">
                Campaign updates
              </h2>
              <p className="font-switzer text-[14px] leading-[18px] text-[#586159]">
                Track the engagement and performance of your campaigns and get updates when a customer interacts with your campaign
              </p>
            </div>
            <label className="relative inline-flex items-center cursor-pointer flex-shrink-0 ml-4">
              <input
                type="checkbox"
                checked={notificationSettings[3].enabled}
                onChange={() => toggleNotification('campaign')}
                className="sr-only peer"
              />
              <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-[#22C55E]"></div>
            </label>
          </div>
        </div>

        {/* Chat messages */}
        <div className="bg-white rounded-xl p-4">
          <div className="flex items-start justify-between">
            <div className="flex-1">
              <h2 className="font-switzer text-[16px] leading-[19px] font-semibold text-[#181B18] mb-1">
                Chat messages
              </h2>
              <p className="font-switzer text-[14px] leading-[18px] text-[#586159]">
                Receive notifications for incoming messages from customers and Get reminders to respond to pending messages
              </p>
            </div>
            <label className="relative inline-flex items-center cursor-pointer flex-shrink-0 ml-4">
              <input
                type="checkbox"
                checked={notificationSettings[4].enabled}
                onChange={() => toggleNotification('chat')}
                className="sr-only peer"
              />
              <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-[#22C55E]"></div>
            </label>
          </div>
        </div>

        {/* Customers invites */}
        <div className="bg-white rounded-xl p-4">
          <div className="flex items-start justify-between">
            <div className="flex-1">
              <h2 className="font-switzer text-[16px] leading-[19px] font-semibold text-[#181B18] mb-1">
                Customers invites
              </h2>
              <p className="font-switzer text-[14px] leading-[18px] text-[#586159]">
                Get notified when Customers you invites registred on or when invitations are sent.
              </p>
            </div>
            <label className="relative inline-flex items-center cursor-pointer flex-shrink-0 ml-4">
              <input
                type="checkbox"
                checked={notificationSettings[5].enabled}
                onChange={() => toggleNotification('customers')}
                className="sr-only peer"
              />
              <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-[#22C55E]"></div>
            </label>
          </div>
        </div>

        {/* Team member invites */}
        <div className="bg-white rounded-xl p-4">
          <div className="flex items-start justify-between">
            <div className="flex-1">
              <h2 className="font-switzer text-[16px] leading-[19px] font-semibold text-[#181B18] mb-1">
                Team member invites
              </h2>
              <p className="font-switzer text-[14px] leading-[18px] text-[#586159]">
                Get notified when new members join your team or when invitations are sent.
              </p>
            </div>
            <label className="relative inline-flex items-center cursor-pointer flex-shrink-0 ml-4">
              <input
                type="checkbox"
                checked={notificationSettings[6].enabled}
                onChange={() => toggleNotification('team')}
                className="sr-only peer"
              />
              <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-[#22C55E]"></div>
            </label>
          </div>
        </div>
      </div>
    </div>
  );
}
