import { useState, useEffect } from 'react';
import { ArrowLeft, Search, Settings } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import ChatScreen from '../chat/ChatScreen';

const NotificationPage = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [selectedNotification, setSelectedNotification] = useState<number | null>(null);
  const [isDesktop, setIsDesktop] = useState(window.innerWidth >= 768);

  const notifications = [
    {
      id: 1,
      type: 'order-canceled',
      title: t('notificationPage.types.orderCanceled'),
      description: t('notificationPage.sampleDescription'),
      time: t('notificationPage.sampleTime.tenMin'),
      isNew: true,
    },
    {
      id: 2,
      type: 'order-received',
      title: t('notificationPage.types.orderReceived'),
      description: t('notificationPage.sampleDescription'),
      time: t('notificationPage.sampleTime.twentyTwoMin'),
      isNew: false,
    },
  ];

  useEffect(() => {
    const handleResize = () => setIsDesktop(window.innerWidth >= 768);
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  const handleNotificationClick = (notificationId: number) => {
    if (isDesktop) setSelectedNotification(notificationId);
    else navigate(`/supplier/chat/${notificationId}`);
  };

  return (
    <div className="flex h-screen">
      <div className={`w-full md:w-1/2 flex flex-col bg-white ${selectedNotification && isDesktop ? 'border-r' : ''}`}>
        <header className="flex justify-between items-center p-4 border-b">
          <button onClick={() => navigate(-1)}><ArrowLeft /></button>
          <h1 className="text-xl font-bold">{t('notificationPage.title')}</h1>
          <div className="flex items-center space-x-4">
            <Search /><Settings />
          </div>
        </header>

        <main className="p-4 overflow-y-auto">
          <div className="flex space-x-2 mb-4 overflow-x-auto pb-2">
            <button className="px-4 py-2 bg-green-500 text-white rounded-full">{t('notificationPage.filters.all')}</button>
            <button className="px-4 py-2 bg-gray-100 text-gray-700 rounded-full">{t('notificationPage.filters.orders')}</button>
            <button className="px-4 py-2 bg-gray-100 text-gray-700 rounded-full">{t('notificationPage.filters.invitations')}</button>
            <button className="px-4 py-2 bg-gray-100 text-gray-700 rounded-full">{t('notificationPage.filters.others')}</button>
          </div>

          <div className="space-y-4">
            {notifications.map(notification => (
              <div key={notification.id}
                className={`p-4 rounded-lg flex items-start space-x-4 cursor-pointer ${notification.isNew ? 'bg-green-50 border border-green-200' : 'bg-gray-50'}`}
                onClick={() => handleNotificationClick(notification.id)}>
                <div className={`w-10 h-10 rounded-full flex items-center justify-center ${notification.type === 'order-canceled' ? 'bg-green-100' : 'bg-gray-100'}`}>
                  <span className="text-xl">🛍️</span>
                </div>
                <div className="flex-1">
                  <p className="font-semibold">{notification.title}</p>
                  <p className="text-sm text-gray-600">{notification.description}</p>
                </div>
                <div className="text-right">
                  <p className="text-xs text-gray-500">{notification.time}</p>
                  {notification.isNew && <span className="w-2 h-2 bg-blue-500 rounded-full inline-block mt-1" />}
                </div>
              </div>
            ))}
          </div>
        </main>
      </div>

      {isDesktop && (
        <div className="w-1/2">
          {selectedNotification ? (
            <ChatScreen isDesktop={isDesktop} />
          ) : (
            <div className="flex items-center justify-center h-full bg-gray-100">
              <p className="text-gray-500">{t('notificationPage.selectPrompt')}</p>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default NotificationPage;