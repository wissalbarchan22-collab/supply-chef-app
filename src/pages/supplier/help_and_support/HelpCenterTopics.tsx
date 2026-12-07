import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Search, BookOpen, ChevronRight } from 'lucide-react';

interface Topic {
  id: string;
  title: string;
  description: string;
}

interface Category {
  id: string;
  name: string;
  topics: Topic[];
}

const helpTopics: Category[] = [
  {
    id: 'getting-started',
    name: 'Getting Started',
    topics: [
      { id: 'acc-creation', title: 'Creating Your Supplier Account', description: 'A step-by-step guide to get your business registered on Roko.' },
      { id: 'profile-setup', title: 'Setting Up Your Supplier Profile', description: 'Complete your profile to attract more customers.' },
      { id: 'catalog-mng', title: 'Managing Your Product Catalog', description: 'Learn how to add, edit, and organize your products.' },
    ]
  },
  {
    id: 'orders',
    name: 'Orders & Customers',
    topics: [
      { id: 'manage-orders', title: 'How to Manage Incoming Orders', description: 'Accept, track, and fulfill orders from your customers.' },
      { id: 'add-customers', title: 'Adding and Inviting Customers', description: 'Connect with your existing customers on Roko.' },
      { id: 'comm-customers', title: 'Communicating with Customers', description: 'Use our chat feature to talk to your customers.' },
    ]
  },
  {
    id: 'payments',
    name: 'Payments & Billing',
    topics: [
      { id: 'setup-payouts', title: 'Setting Up Payouts', description: 'Configure your bank account to receive payments.' },
      { id: 'invoicing', title: 'How Invoicing Works', description: 'Understand the automated invoicing process.' },
    ]
  },
];

export default function HelpCenterTopics() {
  const navigate = useNavigate();
  const { categoryId } = useParams<{ categoryId: string }>();
  const [searchQuery, setSearchQuery] = useState('');
  
  const onBack = () => navigate(-1);

  const category = helpTopics.find(c => c.id === categoryId);

  const filteredTopics = category?.topics.filter(topic => 
    topic.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
    topic.description.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div className="min-h-screen bg-white">
      <div className="max-w-4xl mx-auto">
        {/* Header */}
        <div className="flex items-center px-4 md:px-8 py-4 md:py-6 border-b border-gray-200">
          <button onClick={onBack} className="p-2 -ml-2">
            <ArrowLeft className="w-5 md:w-6 h-5 md:h-6 text-gray-900" />
          </button>
          <h1 className="text-xl md:text-2xl lg:text-3xl text-gray-900 font-normal ml-3 md:ml-6">
            {category ? category.name : 'Help Topics'}
          </h1>
        </div>

        {/* Search Bar */}
        <div className="px-4 md:px-8 py-6">
          <div className="relative">
            <Search className="absolute left-4 top-1/2 transform -translate-y-1/2 w-5 md:w-6 h-5 md:h-6 text-gray-400" />
            <input
              type="text"
              placeholder={`Search in ${category ? category.name : 'Help Topics'}...`}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-12 md:pl-14 pr-4 py-3 bg-gray-50 rounded-full border-2 border-transparent focus:border-green-500 text-base text-gray-900 placeholder-gray-500 focus:outline-none transition-colors"
            />
          </div>
        </div>

        {/* Topics List */}
        <div className="px-4 md:px-8 pb-8">
          <div className="border-t border-gray-200">
            {filteredTopics && filteredTopics.length > 0 ? (
              filteredTopics.map((topic) => (
                <button 
                  key={topic.id} 
                  onClick={() => navigate(`/supplier/help_and_support/topic/${topic.id}`)}
                  className="w-full text-left py-5 px-2 border-b border-gray-200 flex items-center justify-between hover:bg-gray-50 transition-colors group"
                >
                  <div className="flex items-start gap-4">
                    <BookOpen className="w-6 h-6 text-green-600 mt-1 flex-shrink-0" />
                    <div>
                      <h2 className="text-base md:text-lg font-semibold text-gray-900">{topic.title}</h2>
                      <p className="text-sm text-gray-600">{topic.description}</p>
                    </div>
                  </div>
                  <ChevronRight className="w-5 h-5 text-gray-400 group-hover:text-gray-600 transition-colors flex-shrink-0" />
                </button>
              ))
            ) : (
              <div className="text-center py-10 text-gray-500">
                <p>No topics found.</p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
