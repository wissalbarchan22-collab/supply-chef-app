import React, { useState } from 'react';
import { ArrowLeft, Search, HelpCircle } from 'lucide-react';
import { useNavigate, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';

interface Topic {
  id: string;
  title: string;
  category: string;
}

export default function HelpCenterTopics() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { categoryId } = useParams();
  const [searchQuery, setSearchQuery] = useState('');

  const topics: Topic[] = [
    { id: '1',  title: 'Ajouter de nouveaux fournisseurs',       category: 'orders'      },
    { id: '2',  title: 'Rôles et permissions',                    category: 'team'        },
    { id: '3',  title: 'Suivre vos commandes',                    category: 'orders'      },
    { id: '4',  title: 'Configurer votre inventaire',             category: 'inventory'   },
    { id: '5',  title: 'Offres fournisseurs',                     category: 'marketplace' },
    { id: '6',  title: 'Filtrer et gérer vos commandes',          category: 'orders'      },
    { id: '7',  title: 'Gérer vos zones de stockage',             category: 'inventory'   },
    { id: '8',  title: 'Ajouter des membres à l\'équipe',         category: 'team'        },
    { id: '9',  title: 'Passer des commandes sur la marketplace', category: 'marketplace' },
    { id: '10', title: 'Enregistrer les pertes',                  category: 'inventory'   },
    { id: '11', title: 'Alertes de stock bas',                    category: 'inventory'   },
    { id: '12', title: 'Gérer les communications fournisseurs',   category: 'orders'      },
  ];

  const filteredTopics = topics.filter(topic => {
    const matchesSearch = topic.title.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesCategory = !categoryId || topic.category === categoryId;
    return matchesSearch && matchesCategory;
  });

  const getCategoryTitle = () => {
    if (!categoryId) return 'Tous les sujets';

    switch (categoryId) {
      case 'orders':
        return t('helpAndSupport.categories.orders.title');
      case 'inventory':
        return t('helpAndSupport.categories.inventory.title');
      case 'marketplace':
        return t('helpAndSupport.categories.marketplace.title');
      case 'team':
        return t('helpAndSupport.categories.team.title');
      default:
        return 'Tous les sujets';
    }
  };

  return (
    <div className="min-h-screen bg-white">
      <header className="sticky top-0 z-10 bg-white px-4 py-3 flex items-center gap-4 border-b border-[#E5E7EB]">
        <button onClick={() => navigate(-1)} className="text-[#111827]">
          <ArrowLeft className="w-6 h-6" />
        </button>
        <h1 className="text-[20px] leading-[28px] font-medium text-[#111827]">
          {getCategoryTitle()}
        </h1>
      </header>

      <div className="p-4">
        <div className="relative mb-6">
          <Search className="absolute left-4 top-1/2 transform -translate-y-1/2 text-[#3B403C] w-5 h-5" />
          <input
            type="text"
            placeholder="Rechercher un sujet…"
            className="w-full pl-12 pr-4 py-3 bg-[#F6F7F6] rounded-full text-[#111827] placeholder-[#909891] focus:outline-none focus:ring-2 focus:ring-green-500"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </div>

        <div className="space-y-4">
          {filteredTopics.length > 0 ? (
            filteredTopics.map((topic) => (
              <button
                key={topic.id}
                onClick={() => navigate(`/restaurant/help_and_support/topic/${topic.id}`)}
                className="w-full p-4 text-left border-b border-[#E5E7EB] hover:bg-[#F6F7F6] transition-colors"
              >
                <h3 className="text-[17px] leading-5 text-[#111827]">
                  {topic.title}
                </h3>
              </button>
            ))
          ) : (
            <p className="text-center text-[14px] text-[#6B7280] mt-8">
              Aucun sujet trouvé pour « {searchQuery} »
            </p>
          )}
        </div>
      </div>

      {/* Bouton contact flottant */}
      <button
        onClick={() => navigate('/restaurant/help_and_support/contact')}
        className="fixed right-4 bottom-24 w-14 h-14 bg-[#22C55E] rounded-full flex items-center justify-center shadow-lg"
      >
        <HelpCircle className="w-6 h-6 text-white" />
      </button>
    </div>
  );
}