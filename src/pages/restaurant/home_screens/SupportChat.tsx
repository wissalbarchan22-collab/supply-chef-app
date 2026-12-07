
import React, { useState, useRef, useEffect } from 'react';
import { ArrowLeft, Phone, Mail, Camera, Send, Check, CheckCheck, Paperclip } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { format } from 'date-fns';
import { enUS, fr } from 'date-fns/locale';

interface Message {
  id: string;
  text: string;
  sender: 'user' | 'support';
  timestamp: Date;
  status: 'sent' | 'delivered' | 'read';
  attachment?: {
    type: 'image' | 'document';
    url: string;
    name: string;
  };
}

interface SupportTopic {
  id: string;
  text: string;
}

export default function SupportChat() {
  const navigate = useNavigate();
  const { t, i18n } = useTranslation();
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const [message, setMessage] = useState('');
  const [messages, setMessages] = useState<Message[]>([
    {
      id: '1',
      text: t('supportChat.initialMessage'),
      sender: 'support',
      timestamp: new Date(),
      status: 'read'
    }
  ]);

  const supportTopics: SupportTopic[] = [
    { id: '1', text: t('supportChat.topics.cannotOrder') },
    { id: '2', text: t('supportChat.topics.helpWithSupplier') },
    { id: '3', text: t('supportChat.topics.trackInventory') },
    { id: '4', text: t('supportChat.topics.scanInvoice') }
  ];

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  const handleSendMessage = () => {
    if (!message.trim() && !selectedFile) return;

    const newMessage: Message = {
      id: Date.now().toString(),
      text: message,
      sender: 'user',
      timestamp: new Date(),
      status: 'sent'
    };

    if (selectedFile) {
      newMessage.attachment = {
        type: 'image',
        url: URL.createObjectURL(selectedFile),
        name: selectedFile.name
      };
    }

    setMessages(prev => [...prev, newMessage]);
    setMessage('');
    setSelectedFile(null);

    // Simulate support response after 1 second
    setTimeout(() => {
      const supportMessage: Message = {
        id: (Date.now() + 1).toString(),
        text: t('supportChat.supportResponse'),
        sender: 'support',
        timestamp: new Date(),
        status: 'read'
      };
      setMessages(prev => [...prev, supportMessage]);
    }, 1000);
  };

  const [selectedFile, setSelectedFile] = useState<File | null>(null);

  const handleFileSelect = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      setSelectedFile(file);
    }
  };

  const handleTopicSelect = (topic: SupportTopic) => {
    const newMessage: Message = {
      id: Date.now().toString(),
      text: topic.text,
      sender: 'user',
      timestamp: new Date(),
      status: 'sent'
    };
    setMessages(prev => [...prev, newMessage]);
  };

  const getMessageStatus = (status: string) => {
    switch (status) {
      case 'sent':
        return <Check className="w-4 h-4 text-gray-400" />;
      case 'delivered':
        return <CheckCheck className="w-4 h-4 text-gray-400" />;
      case 'read':
        return <CheckCheck className="w-4 h-4 text-blue-500" />;
      default:
        return null;
    }
  };

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col">
      <header className="bg-white px-4 py-3 flex items-center justify-between border-b border-gray-200">
        <div className="flex items-center gap-3">
          <button onClick={() => navigate(-1)} className="text-gray-600">
            <ArrowLeft className="w-6 h-6" />
          </button>
          <div>
            <h1 className="text-lg font-medium text-gray-900">{t('supportChat.title')}</h1>
            <p className="text-sm text-gray-500">{t('supportChat.replyTime')}</p>
          </div>
        </div>
        <div className="flex items-center gap-4">
          <a href="tel:+1234567890" className="text-gray-600">
            <Phone className="w-6 h-6" />
          </a>
          <a href="mailto:support@supplychef.com" className="text-gray-600">
            <Mail className="w-6 h-6" />
          </a>
        </div>
      </header>

      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {messages.map((msg, index) => (
          <div
            key={msg.id}
            className={`flex ${msg.sender === 'user' ? 'justify-end' : 'justify-start'}`}
          >
            <div
              className={`max-w-[80%] rounded-2xl p-4 ${
                msg.sender === 'user' 
                  ? 'bg-green-500 text-white' 
                  : 'bg-white text-gray-900 border border-gray-200'
              }`}
            >
              {msg.attachment && (
                <div className="mb-2">
                  <img 
                    src={msg.attachment.url} 
                    alt={msg.attachment.name}
                    className="rounded-lg max-w-full h-auto" 
                  />
                </div>
              )}
              <p>{msg.text}</p>
              <div className={`flex items-center justify-end gap-1 mt-1 text-xs ${
                msg.sender === 'user' ? 'text-white/80' : 'text-gray-500'
              }`}>
                {format(msg.timestamp, 'HH:mm', { locale: i18n.language === 'fr' ? fr : enUS })}
                {msg.sender === 'user' && getMessageStatus(msg.status)}
              </div>
            </div>
          </div>
        ))}
        
        {messages.length === 1 && (
          <div className="space-y-2">
            {supportTopics.map(topic => (
              <button
                key={topic.id}
                onClick={() => handleTopicSelect(topic)}
                className="w-full p-4 text-left rounded-xl border border-green-500 text-green-700 hover:bg-green-50 transition-colors"
              >
                {topic.text}
              </button>
            ))}
          </div>
        )}
        
        <div ref={messagesEndRef} />
      </div>

      <div className="bg-white border-t border-gray-200 p-4">
        <div className="flex items-center gap-4">
          <button className="w-8 h-8 flex items-center justify-center">
            <Camera className="w-6 h-6 text-green-700" />
          </button>
          
          <div className="flex-1 bg-gray-100 rounded-full flex items-center">
            <input
              type="text"
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder={t('supportChat.typeMessagePlaceholder')}
              className="flex-1 px-4 py-2 bg-transparent focus:outline-none text-gray-700"
              onKeyPress={(e) => {
                if (e.key === 'Enter') {
                  handleSendMessage();
                }
              }}
            />
          </div>
          
          <button
            onClick={handleSendMessage}
            className="w-8 h-8 flex items-center justify-center"
          >
            <Send className="w-6 h-6 text-green-700" />
          </button>
        </div>
      </div>
    </div>
  );
}
