import { useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, ThumbsUp, ThumbsDown, ChevronRight } from 'lucide-react';

const TOPIC_CONTENT: { [key: string]: React.ReactNode } = {
    'acc-creation': (
        <div>
            <p>To create a supplier account on Roko, follow these simple steps:</p>
            <ol className="list-decimal list-inside space-y-2">
                <li>Download the Roko app from the App Store or Google Play Store.</li>
                <li>Open the app and select "Get Started".</li>
                <li>Choose "Supplier" as your business type.</li>
                <li>Enter your business information, including name, contact details, and address.</li>
                <li>Verify your email address and phone number to complete the registration.</li>
            </ol>
            <p>Once your account is created, you can proceed to set up your profile and catalog.</p>
        </div>
    ),
    'profile-setup': (
        <div>
            <p>A complete and attractive profile can help you get more customers. Here’s how to set it up:</p>
            <ul className="list-disc list-inside space-y-2">
                <li><strong>Business Logo:</strong> Upload a high-quality logo for your business.</li>
                <li><strong>Delivery Areas:</strong> Specify the regions or zones you deliver to.</li>
                <li><strong>Delivery Days and Cut-off Times:</strong> Let customers know your ordering schedule. This is very important for them to plan their orders.</li>
                <li><strong>About Us:</strong> Write a brief description of your business and what you specialize in.</li>
            </ul>
        </div>
    ),
    'catalog-mng': (
         <div>
            <p>Your product catalog is your digital storefront. Keep it updated for your customers.</p>
            <h3 className="text-xl font-semibold mt-4 mb-2">Adding a Product</h3>
            <p>Go to "My Catalog" and tap on "Add Product". You'll need to provide details like product name, description, price, unit of measurement (e.g., kg, box, piece), and add a clear photo.</p>
            <h3 className="text-xl font-semibold mt-4 mb-2">Creating Categories</h3>
            <p>Organize your products into categories like "Fresh Vegetables", "Dairy", or "Beverages" to make it easier for restaurants to browse and find what they need.</p>
        </div>
    ),
    'manage-orders': (
        <div>
            <p>Efficiently managing orders is key to customer satisfaction.</p>
             <p>When a new order comes in, you will receive a notification. You can view all your upcoming orders in the "Orders" tab. You can then accept the order, prepare it for delivery, and update its status to "Out for Delivery" and "Delivered".</p>
        </div>
    ),
    'add-customers': (
        <div>
            <p>You can connect with your existing customers on Roko or find new ones.</p>
            <p>To add an existing customer, go to the "Customers" tab and tap "Add Customer". You can search for them if they are already on Roko or invite them to join via email or a sharable link. Once they accept, they can start ordering from you directly.</p>
        </div>
    ),
    'comm-customers': (
        <div>
            <p>Direct communication is easy with Roko's built-in chat feature.</p>
            <p>You can chat with any of your connected customers directly through the app. This is useful for confirming order details, clarifying questions, or informing them about new products or promotions. All communications are saved for your reference.</p>
        </div>
    ),
    'setup-payouts': (
        <div>
            <p>Getting paid is simple and secure. To receive payments for your orders, you need to set up your payout account.</p>
            <p>Navigate to "My Company" &gt; "Payments & Billing" and follow the instructions to link your bank account. We partner with a secure payment processor to ensure your financial data is safe.</p>
        </div>
    ),
    'invoicing': (
        <div>
            <p>Roko automates invoicing to save you time.</p>
            <p>For every completed order, an invoice is automatically generated and sent to the customer. You can access all your past invoices in the "Payments & Billing" section. This helps you keep track of your sales and makes accounting easier.</p>
        </div>
    )
};


const helpTopics: {id: string, name: string, topics: {id: string, title: string}[]}[] = [
  {
    id: 'getting-started',
    name: 'Getting Started',
    topics: [
      { id: 'acc-creation', title: 'Creating Your Supplier Account' },
      { id: 'profile-setup', title: 'Setting Up Your Supplier Profile' },
      { id: 'catalog-mng', title: 'Managing Your Product Catalog' },
    ]
  },
  {
    id: 'orders',
    name: 'Orders & Customers',
    topics: [
      { id: 'manage-orders', title: 'How to Manage Incoming Orders' },
      { id: 'add-customers', title: 'Adding and Inviting Customers' },
      { id: 'comm-customers', title: 'Communicating with Customers' },
    ]
  },
  {
    id: 'payments',
    name: 'Payments & Billing',
    topics: [
      { id: 'setup-payouts', title: 'Setting Up Payouts' },
      { id: 'invoicing', title: 'How Invoicing Works' },
    ]
  },
];

const allTopics = helpTopics.flatMap(category =>
  category.topics.map(topic => ({ ...topic, categoryName: category.name, categoryId: category.id }))
);


export default function HelpTopic() {
  const navigate = useNavigate();
  const { topicId } = useParams<{ topicId: string }>();

  const topicInfo = allTopics.find(t => t.id === topicId);
  const topicContent = topicInfo ? TOPIC_CONTENT[topicInfo.id] : null;

  const onBack = () => navigate(-1);

  if (!topicInfo || !topicContent) {
    return (
        <div className="min-h-screen bg-white flex flex-col items-center justify-center text-center px-4">
            <p className="text-xl text-gray-600">Sorry, we couldn't find that help topic.</p>
            <button onClick={() => navigate('/supplier/help_and_support')} className="mt-4 text-green-600 font-semibold">
                Back to Help & Support
            </button>
        </div>
    );
  }

  return (
    <div className="min-h-screen bg-white">
      <div className="max-w-4xl mx-auto">
        {/* Header */}
        <div className="flex items-center px-4 md:px-8 py-4 md:py-6 border-b border-gray-200">
          <button onClick={onBack} className="p-2 -ml-2">
            <ArrowLeft className="w-5 md:w-6 h-5 md:h-6 text-gray-900" />
          </button>
          <div className="ml-3 md:ml-6">
            <button 
                onClick={() => navigate(`/supplier/help_and_support/topics/${topicInfo.categoryId}`)} 
                className="text-sm text-green-600 hover:underline flex items-center"
            >
                {topicInfo.categoryName}
            </button>
            <h1 className="text-xl md:text-2xl lg:text-3xl text-gray-900 font-normal -mt-1">{topicInfo.title}</h1>
          </div>
        </div>

        {/* Topic Content */}
        <div className="px-4 md:px-8 py-8 md:py-12 prose prose-lg max-w-none text-gray-800">
          {topicContent}
        </div>
        
        {/* Was this helpful? */}
        <div className="px-4 md:px-8 pb-8 md:pb-12 border-t border-gray-200 pt-8 text-center">
            <p className="text-base text-gray-600 mb-4">Was this article helpful?</p>
            <div className="flex justify-center gap-4">
                <button className="px-6 py-2 rounded-full border border-gray-300 hover:bg-gray-100 flex items-center gap-2 transition-colors">
                    <ThumbsUp className="w-5 h-5 text-gray-500" /> Yes
                </button>
                <button className="px-6 py-2 rounded-full border border-gray-300 hover:bg-gray-100 flex items-center gap-2 transition-colors">
                    <ThumbsDown className="w-5 h-5 text-gray-500" /> No
                </button>
            </div>
        </div>

      </div>
    </div>
  );
}
