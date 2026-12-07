import { useState } from 'react';
import { Search, X } from 'lucide-react';

// Mock data for supplier's team members
const allTeamMembers = [
  { id: '1', name: 'Mikel Smith', role: 'Staff' },
  { id: '2', name: 'John Doe', role: 'Sales Rep' },
  { id: '3', name: 'Jane Doe', role: 'Admin' },
  { id: '4', name: 'Peter Jones', role: 'Driver' },
  { id: '5', name: 'Mary Jane', role: 'Staff' },
];

const TeamMemberSelectItem = ({ name, role, isSelected, onSelect }: { name: string, role: string, isSelected: boolean, onSelect: () => void }) => (
  <div className="flex items-center justify-between py-3 cursor-pointer" onClick={onSelect}>
    <div className="flex items-center gap-3">
      <div className="w-10 h-10 bg-gray-300 rounded-full flex-shrink-0" />
      <div>
        <p className="font-medium">{name}</p>
        <p className="text-sm text-gray-500">{role}</p>
      </div>
    </div>
    <input
      type="checkbox"
      checked={isSelected}
      readOnly
      className="form-checkbox h-5 w-5 text-green-600 rounded border-gray-300 focus:ring-green-500"
    />
  </div>
);

const AddTeamMemberPopup = ({ isOpen, onClose, onAddMembers, existingMembers }: { isOpen: boolean; onClose: () => void; onAddMembers: (selected: any[]) => void; existingMembers: any[] }) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedMembers, setSelectedMembers] = useState<string[]>([]);

  if (!isOpen) return null;

  const handleSelectMember = (memberId: string) => {
    setSelectedMembers(prev =>
      prev.includes(memberId)
        ? prev.filter(id => id !== memberId)
        : [...prev, memberId]
    );
  };

  const existingMemberIds = existingMembers.map(em => em.id);
  
  const availableMembers = allTeamMembers.filter(member => 
    !existingMemberIds.includes(member.id) &&
    member.name.toLowerCase().includes(searchTerm.toLowerCase())
  );
  
  const handleAddClick = () => {
    const membersToAdd = allTeamMembers.filter(m => selectedMembers.includes(m.id));
    onAddMembers(membersToAdd);
    onClose();
  }

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
      <div className="bg-white rounded-lg shadow-xl w-full max-w-md mx-4">
        <div className="p-4 border-b flex justify-between items-center">
          <h2 className="text-xl font-medium">Add team member</h2>
          <button onClick={onClose}><X className="w-6 h-6 text-gray-500" /></button>
        </div>

        <div className="p-4 border-b">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
            <input
              type="text"
              placeholder="Search"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full bg-gray-100 border-none rounded-lg pl-10 pr-4 py-2 focus:ring-2 focus:ring-green-500"
            />
          </div>
        </div>

        <div className="p-4 max-h-64 overflow-y-auto divide-y divide-gray-200">
          {availableMembers.map(member => (
            <TeamMemberSelectItem
              key={member.id}
              name={member.name}
              role={member.role}
              isSelected={selectedMembers.includes(member.id)}
              onSelect={() => handleSelectMember(member.id)}
            />
          ))}
        </div>

        <div className="p-4 bg-gray-50 flex justify-end gap-3 rounded-b-lg">
          <button
            onClick={onClose}
            className="px-4 py-2 bg-white border border-gray-300 rounded-md text-sm font-medium text-gray-700 hover:bg-gray-50"
          >
            Cancel
          </button>
          <button
            onClick={handleAddClick}
            disabled={selectedMembers.length === 0}
            className="px-4 py-2 bg-green-600 border border-transparent rounded-md text-sm font-medium text-white hover:bg-green-700 disabled:bg-green-300"
          >
            Add
          </button>
        </div>
      </div>
    </div>
  );
};

export default AddTeamMemberPopup;
