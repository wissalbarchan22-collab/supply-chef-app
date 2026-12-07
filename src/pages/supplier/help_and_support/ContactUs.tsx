import { useNavigate } from 'react-router-dom';
import { ArrowLeft, Phone, MessageSquare, Mail } from 'lucide-react';

export default function ContactUs() {
  const navigate = useNavigate();
  const onBack = () => navigate(-1);

  const contactOptions = [
    {
      icon: Phone,
      title: 'Call Us',
      description: 'Our support team is available from 9am to 6pm.',
      contact: '+1 (555) 123-4567',
      buttonText: 'Call Now',
      action: 'tel:+1-555-123-4567'
    },
    {
      icon: MessageSquare,
      title: 'Chat With Us',
      description: 'Get instant answers from our support agents.',
      contact: 'Live Chat',
      buttonText: 'Start Chat',
      action: '#' // Placeholder for chat action
    },
    {
      icon: Mail,
      title: 'Email Us',
      description: 'Send us your questions and we\'ll get back to you.',
      contact: 'support@roko.app',
      buttonText: 'Send Email',
      action: 'mailto:support@roko.app'
    }
  ];

  return (
    <div className="min-h-screen bg-white">
      <div className="max-w-4xl mx-auto">
        {/* Header */}
        <div className="flex items-center px-4 md:px-8 py-4 md:py-6 border-b border-gray-200">
          <button onClick={onBack} className="p-2 -ml-2">
            <ArrowLeft className="w-5 md:w-6 h-5 md:h-6 text-gray-900" />
          </button>
          <h1 className="text-xl md:text-2xl lg:text-3xl text-gray-900 font-normal ml-3 md:ml-6">Contact Us</h1>
        </div>

        {/* Contact Info Section */}
        <div className="px-4 md:px-8 py-8 md:py-12">
          <div className="text-center mb-10 md:mb-12">
            <h2 className="text-2xl md:text-3xl lg:text-4xl text-gray-900 font-normal mb-3">Get in Touch</h2>
            <p className="text-base md:text-lg text-gray-600 max-w-2xl mx-auto">
              We're here to help with any questions you may have. Choose one of the options below to connect with our support team.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 md:gap-8">
            {contactOptions.map((option, index) => {
              const IconComponent = option.icon;
              return (
                <div key={index} className="bg-green-50 rounded-lg p-6 flex flex-col items-center text-center">
                  <div className="bg-white rounded-full p-4 mb-4 shadow-md">
                    <IconComponent className="w-8 h-8 text-green-600" />
                  </div>
                  <h3 className="text-lg md:text-xl font-semibold text-gray-900 mb-2">{option.title}</h3>
                  <p className="text-sm text-gray-600 mb-4 flex-grow">{option.description}</p>
                  <p className="text-base font-semibold text-green-700 mb-5">{option.contact}</p>
                  <a 
                    href={option.action}
                    className="w-full bg-green-600 text-white font-semibold py-3 px-4 rounded-lg hover:bg-green-700 transition-colors text-center"
                  >
                    {option.buttonText}
                  </a>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
