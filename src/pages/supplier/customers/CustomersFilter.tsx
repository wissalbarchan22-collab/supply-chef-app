import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, X } from 'lucide-react';

const customerCategories = [
  'All', 'Frequently ordering', 'First order', 'At risk', 'In my area',
  'Stopped ordering', 'No order yet', 'Reduce ordering'
];

const tags = [
  { name: 'New Customer', color: 'blue' },
  { name: 'Loyal Customer', color: 'green' },
  { name: 'At-Risk Customer', color: 'red' },
  { name: 'Preferred Customer', color: 'green' },
  { name: 'Nearby Customer', color: 'yellow' },
  { name: 'Highly Engaged', color: 'green' },
  { name: 'Inactive Customer', color: 'yellow' },
  { name: 'Reactivated Customer', color: 'blue' },
];

const CustomersFilter: React.FC = () => {
  const navigate = useNavigate();
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [selectedTags, setSelectedTags] = useState<string[]>(['New Customer', 'Loyal Customer']);

  const handleTagClick = (tagName: string) => {
    setSelectedTags(prev => 
      prev.includes(tagName) ? prev.filter(t => t !== tagName) : [...prev, tagName]
    );
  };
  
  const handleClearAll = () => {
    setSelectedCategory('All');
    setSelectedTags([]);
  };

  const handleApplyFilter = () => {
    const params = new URLSearchParams();
    if (selectedCategory !== 'All') {
      params.set('category', selectedCategory);
    }
    if (selectedTags.length > 0) {
      params.set('tags', selectedTags.join(','));
    }
    navigate(`/supplier/customers?${params.toString()}`);
  }

  const handleClose = () => {
    navigate(-1);
  };

  return (
    <div className="fixed inset-0 bg-white z-50 h-screen flex flex-col">
      <header className="flex items-center justify-between p-4 border-b border-gray-200">
        <button onClick={handleClose}>
          <ArrowLeft className="w-6 h-6" />
        </button>
        <h2 className="text-lg font-medium">Filter</h2>
        <div className="w-6"></div>
      </header>

      <main className="flex-1 overflow-y-auto p-4 space-y-6">
        <div>
          <label className="text-sm font-medium text-gray-700">Customer name</label>
          <div className="mt-1 relative">
            <select className="w-full bg-gray-100 border-gray-100 rounded-md p-3 appearance-none">
              <option>All customer</option>
            </select>
          </div>
        </div>

        <div>
          <label className="text-sm font-medium text-gray-700">Customer category</label>
          <div className="mt-2 flex flex-wrap gap-2">
            {customerCategories.map(category => (
              <button
                key={category}
                onClick={() => setSelectedCategory(category)}
                className={`px-4 py-2 rounded-full text-sm font-medium ${
                  selectedCategory === category
                    ? 'bg-green-600 text-white'
                    : 'bg-gray-100 text-gray-800'
                }`}
              >
                {category}
              </button>
            ))}
          </div>
        </div>

        <div>
          <label className="text-sm font-medium text-gray-700">Sort by tags</label>
          <div className="mt-2 flex flex-wrap gap-2">
            {tags.map(tag => {
              const isSelected = selectedTags.includes(tag.name);
              return (
                <button
                  key={tag.name}
                  onClick={() => handleTagClick(tag.name)}
                  className={`flex items-center px-3 py-1.5 rounded-full text-sm font-medium border ${
                    isSelected
                      ? `bg-${tag.color}-100 text-${tag.color}-800 border-${tag.color}-300`
                      : 'bg-white text-gray-800 border-gray-300'
                  }`}
                >
                  {isSelected && <X className="w-4 h-4 mr-1" />}
                  {tag.name}
                </button>
              );
            })}
          </div>
        </div>
      </main>

      <footer className="p-4 border-t border-gray-200 bg-white flex items-center justify-between">
        <button onClick={handleClearAll} className="text-gray-700 font-medium">
          Clear All
        </button>
        <button onClick={handleApplyFilter} className="bg-green-600 text-white px-8 py-3 rounded-full font-semibold">
          Apply Filter
        </button>
      </footer>
    </div>
  );
};

export default CustomersFilter;
