import { X } from 'lucide-react';
import { useState, useEffect } from 'react';

const units = ['Liter', 'Case', 'Kg', 'Bottle', 'Box', 'Pack', 'Bunch', 'Other'];

const EditProductOverlay = ({ product, onClose, onSave, categories }) => {
  const [selectedUnit, setSelectedUnit] = useState(null);

  useEffect(() => {
    if (product) {
      setSelectedUnit(product.unit);
    }
  }, [product]);

  if (!product) return null;

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex justify-center items-center">
      <div className="bg-white rounded-2xl w-full max-w-md p-6">
        <div className="flex justify-between items-center mb-6">
          <h2 className="text-xl font-medium">Edit product</h2>
          <button onClick={onClose}>
            <X className="w-6 h-6" />
          </button>
        </div>
        
        <form onSubmit={(e) => { e.preventDefault(); onSave(); }}>
          <div className="mb-4">
            <label htmlFor="productName" className="block text-sm font-medium text-gray-500 mb-1">Product name</label>
            <input
              type="text"
              id="productName"
              defaultValue={product.name}
              className="w-full p-3 border rounded-lg"
            />
          </div>

          <div className="mb-4">
            <p className="block text-sm font-medium text-gray-500 mb-2">Product Unit</p>
            <div className="flex flex-wrap gap-2">
              {units.map(unit => (
                <button
                  key={unit}
                  type="button"
                  onClick={() => setSelectedUnit(unit.toLowerCase())}
                  className={`px-4 py-2 rounded-full text-sm font-medium ${selectedUnit === unit.toLowerCase() ? 'bg-green-600 text-white' : 'bg-gray-200 text-gray-700'}`}
                >
                  {unit}
                </button>
              ))}
            </div>
          </div>

          <div className="mb-4">
            <label htmlFor="productPrice" className="block text-sm font-medium text-gray-500 mb-1">Product price</label>
            <div className="relative">
              <span className="absolute inset-y-0 left-0 pl-3 flex items-center text-gray-500">$</span>
              <input
                type="text"
                id="productPrice"
                defaultValue={product.price}
                className="w-full p-3 pl-7 border rounded-lg"
              />
            </div>
          </div>

          <div className="mb-6">
            <label htmlFor="productCategory" className="block text-sm font-medium text-gray-500 mb-1">Product Category</label>
            <select
              id="productCategory"
              defaultValue={product.category}
              className="w-full p-3 border rounded-lg bg-white"
            >
              {categories && categories.map(category => (
                <option key={category} value={category}>{category}</option>
              ))}
            </select>
          </div>

          <button type="submit" className="w-full bg-green-600 text-white font-bold py-3 rounded-full">
            Save
          </button>
        </form>
      </div>
    </div>
  );
};

export default EditProductOverlay;
