import Message from '../../../components/chat/Message';

export default function SupplierMessages() {
  return (
    <div className="flex flex-col">
      <Message
        userName="Farm Fresh"
        text="Hi, your order has delivered to your restaurant so check so!"
        time="2:45 PM"
        showNotificationBadge={true}
      />
      
      {/* Add more messages as needed */}
    </div>
  );
}