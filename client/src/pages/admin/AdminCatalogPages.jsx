import React, { useEffect, useState } from 'react';
import { useDispatch } from 'react-redux';
import { Plus, Edit2, Trash2, Search } from 'lucide-react';
import axiosClient from '../../api/axiosClient';
import { pushToast } from '../../store/uiSlice';
import { formatINR } from '../../utils/formatters';
import { Button, Card, InputField, Modal, SelectField } from '../../components/ui/UiPrimitives';

// ==================== MODULE 2: PRODUCTS (with Packaging Conversions) ====================
export function AdminProductsPage() {
  const dispatch = useDispatch();
  const [products, setProducts] = useState([]);
  const [brands, setBrands] = useState([]);
  const [categories, setCategories] = useState([]);
  const [search, setSearch] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);

  const emptyForm = {
    name: '',
    sku: '',
    brand: '',
    category: '',
    hsnCode: '48201020',
    gstRate: 12,
    mrp: 100,
    wholesalePrice: 70,
    minOrderQty: 1,
    minOrderUnitName: 'Box',
    baseUnitName: 'Piece',
    defaultOrderUnit: 'Box',
    lowStockThreshold: 100,
    shortDescription: '',
    description: '',
    imagesText: '/images/prod-notebook.svg',
    isBestSeller: false,
    isRecommended: false,
    isFeatured: true,
    units: [
      { unitName: 'Piece', unitLevel: 1, parentUnitName: 'Piece', unitsPerParent: 1, conversionToBase: 1, unitWholesalePrice: 70, isDefaultOrderUnit: false },
      { unitName: 'Box', unitLevel: 2, parentUnitName: 'Piece', unitsPerParent: 10, conversionToBase: 10, unitWholesalePrice: 690, isDefaultOrderUnit: true },
      { unitName: 'Carton', unitLevel: 3, parentUnitName: 'Box', unitsPerParent: 20, conversionToBase: 200, unitWholesalePrice: 13500, isDefaultOrderUnit: false },
    ],
  };

  const [form, setForm] = useState(emptyForm);

  const load = async () => {
    const [pRes, bRes, cRes] = await Promise.all([
      axiosClient.get('/catalog/products?includeInactive=true&limit=100'),
      axiosClient.get('/catalog/brands?includeInactive=true'),
      axiosClient.get('/catalog/categories?includeInactive=true'),
    ]);
    setProducts(pRes.data.data || []);
    setBrands(bRes.data.data || []);
    setCategories(cRes.data.data || []);
  };

  useEffect(() => {
    load();
  }, []);

  const openCreate = () => {
    setEditingId(null);
    setForm({
      ...emptyForm,
      brand: brands[0]?._id || '',
      category: categories[0]?._id || '',
    });
    setModalOpen(true);
  };

  const openEdit = (p) => {
    setEditingId(p._id);
    setForm({
      name: p.name,
      sku: p.sku,
      brand: p.brand?._id || p.brand,
      category: p.category?._id || p.category,
      hsnCode: p.hsnCode,
      gstRate: p.gstRate,
      mrp: p.mrp,
      wholesalePrice: p.wholesalePrice,
      minOrderQty: p.minOrderQty,
      minOrderUnitName: p.minOrderUnitName,
      baseUnitName: p.baseUnitName,
      defaultOrderUnit: p.defaultOrderUnit,
      lowStockThreshold: p.lowStockThreshold,
      shortDescription: p.shortDescription || '',
      description: p.description || '',
      imagesText: (p.images || []).join(', '),
      isBestSeller: Boolean(p.isBestSeller),
      isRecommended: Boolean(p.isRecommended),
      isFeatured: Boolean(p.isFeatured),
      units: p.units?.length ? p.units : emptyForm.units,
    });
    setModalOpen(true);
  };

  const handleUnitChange = (idx, field, val) => {
    setForm((prev) => {
      const units = prev.units.map((u, i) => (i === idx ? { ...u, [field]: val } : u));
      return { ...prev, units };
    });
  };

  const handleSave = async (e) => {
    e.preventDefault();
    try {
      const payload = {
        ...form,
        mrp: Number(form.mrp),
        wholesalePrice: Number(form.wholesalePrice),
        gstRate: Number(form.gstRate),
        minOrderQty: Number(form.minOrderQty),
        lowStockThreshold: Number(form.lowStockThreshold),
        images: form.imagesText.split(',').map((s) => s.trim()).filter(Boolean),
        units: form.units.map((u) => ({
          unitName: u.unitName,
          unitLevel: Number(u.unitLevel),
          parentUnitName: u.parentUnitName,
          unitsPerParent: Number(u.unitsPerParent),
          conversionToBase: Number(u.conversionToBase),
          unitWholesalePrice: Number(u.unitWholesalePrice),
          isDefaultOrderUnit: Boolean(u.isDefaultOrderUnit),
        })),
      };
      if (editingId) {
        await axiosClient.put(`/catalog/products/${editingId}`, payload);
        dispatch(pushToast({ type: 'success', title: 'Updated', message: `Product ${payload.sku} updated.` }));
      } else {
        await axiosClient.post('/catalog/products', payload);
        dispatch(pushToast({ type: 'success', title: 'Created', message: `Product ${payload.sku} added to catalog.` }));
      }
      setModalOpen(false);
      load();
    } catch (err) {
      dispatch(pushToast({ type: 'error', title: 'Save Failed', message: err.message }));
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Delete this product SKU?')) return;
    await axiosClient.delete(`/catalog/products/${id}`);
    dispatch(pushToast({ type: 'info', title: 'Deleted', message: 'Product removed.' }));
    load();
  };

  const filtered = products.filter(
    (p) => !search || p.name.toLowerCase().includes(search.toLowerCase()) || p.sku.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-lg font-extrabold text-slate-900">Products & Packaging Units</h1>
          <p className="text-xs text-slate-500">Manage wholesale SKUs, HSN/GST rates, and Carton → Box → Piece conversions</p>
        </div>
        <Button onClick={openCreate}>
          <Plus className="w-4 h-4" /> Add Product SKU
        </Button>
      </div>

      <Card className="p-4 space-y-4">
        <div className="flex items-center gap-2 max-w-sm border border-slate-300 rounded-md px-3 py-1.5">
          <Search className="w-4 h-4 text-slate-400" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by SKU or product name..."
            className="w-full text-xs focus:outline-none"
          />
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-slate-50 text-slate-600 border-b">
              <tr>
                <th className="py-2.5 px-3">Product / SKU</th>
                <th className="py-2.5 px-3">Brand / Category</th>
                <th className="py-2.5 px-3">HSN / GST</th>
                <th className="py-2.5 px-3">Base Rate</th>
                <th className="py-2.5 px-3">Packaging Units</th>
                <th className="py-2.5 px-3">Stock</th>
                <th className="py-2.5 px-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((p) => (
                <tr key={p._id} className="border-b border-slate-100">
                  <td className="py-2.5 px-3">
                    <div className="font-bold text-slate-900">{p.name}</div>
                    <div className="font-mono text-[11px] text-slate-500">{p.sku}</div>
                  </td>
                  <td className="py-2.5 px-3">
                    <div>{p.brand?.name}</div>
                    <div className="text-slate-500">{p.category?.name}</div>
                  </td>
                  <td className="py-2.5 px-3">
                    <div className="font-mono">{p.hsnCode}</div>
                    <div className="text-slate-500">{p.gstRate}% GST</div>
                  </td>
                  <td className="py-2.5 px-3 font-bold">
                    {formatINR(p.wholesalePrice)} / {p.baseUnitName}
                  </td>
                  <td className="py-2.5 px-3">
                    {(p.units || []).map((u) => `${u.unitName}(${u.conversionToBase})`).join(' • ')}
                  </td>
                  <td className="py-2.5 px-3 font-bold text-emerald-700">
                    {p.stockSummary?.available || 0} {p.baseUnitName}s
                  </td>
                  <td className="py-2.5 px-3 text-right space-x-1">
                    <Button size="xs" variant="outline" onClick={() => openEdit(p)}>
                      <Edit2 className="w-3.5 h-3.5" />
                    </Button>
                    <Button size="xs" variant="danger" onClick={() => handleDelete(p._id)}>
                      <Trash2 className="w-3.5 h-3.5" />
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title={editingId ? 'Edit Product SKU' : 'Add Product SKU'} maxWidth="max-w-3xl">
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <InputField label="Product Name *" required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
            <InputField label="SKU Code *" required value={form.sku} onChange={(e) => setForm({ ...form, sku: e.target.value.toUpperCase() })} />
            <SelectField label="Brand *" value={form.brand} onChange={(e) => setForm({ ...form, brand: e.target.value })}>
              {brands.map((b) => <option key={b._id} value={b._id}>{b.name}</option>)}
            </SelectField>
            <SelectField label="Category *" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>
              {categories.map((c) => <option key={c._id} value={c._id}>{c.name}</option>)}
            </SelectField>
            <InputField label="HSN Code *" required value={form.hsnCode} onChange={(e) => setForm({ ...form, hsnCode: e.target.value })} />
            <SelectField label="GST Rate (%)" value={form.gstRate} onChange={(e) => setForm({ ...form, gstRate: Number(e.target.value) })}>
              <option value={0}>0%</option>
              <option value={5}>5%</option>
              <option value={12}>12%</option>
              <option value={18}>18%</option>
              <option value={28}>28%</option>
            </SelectField>
            <InputField label="Base Unit Wholesale Price *" type="number" step="0.01" required value={form.wholesalePrice} onChange={(e) => setForm({ ...form, wholesalePrice: e.target.value })} />
            <InputField label="MRP (Base Unit) *" type="number" step="0.01" required value={form.mrp} onChange={(e) => setForm({ ...form, mrp: e.target.value })} />
            <InputField label="Base Unit Name" value={form.baseUnitName} onChange={(e) => setForm({ ...form, baseUnitName: e.target.value })} />
            <InputField label="Min Order Qty" type="number" value={form.minOrderQty} onChange={(e) => setForm({ ...form, minOrderQty: e.target.value })} />
          </div>

          <InputField label="Image URLs (comma separated)" value={form.imagesText} onChange={(e) => setForm({ ...form, imagesText: e.target.value })} />
          <InputField label="Short Description" value={form.shortDescription} onChange={(e) => setForm({ ...form, shortDescription: e.target.value })} />

          <div className="border-t pt-3">
            <div className="flex items-center justify-between mb-2">
              <h4 className="text-xs font-bold uppercase text-slate-600">Configurable Packaging Conversions</h4>
              <Button
                type="button"
                size="xs"
                variant="outline"
                onClick={() =>
                  setForm((f) => ({
                    ...f,
                    units: [...f.units, { unitName: 'Pallet', unitLevel: f.units.length + 1, parentUnitName: 'Carton', unitsPerParent: 10, conversionToBase: 1000, unitWholesalePrice: 50000, isDefaultOrderUnit: false }],
                  }))
                }
              >
                + Add Unit Level
              </Button>
            </div>
            <div className="space-y-2">
              {form.units.map((u, idx) => (
                <div key={idx} className="grid grid-cols-5 gap-2 items-end bg-slate-50 p-2 rounded">
                  <InputField label="Unit Name" value={u.unitName} onChange={(e) => handleUnitChange(idx, 'unitName', e.target.value)} />
                  <InputField label="Parent Unit" value={u.parentUnitName} onChange={(e) => handleUnitChange(idx, 'parentUnitName', e.target.value)} />
                  <InputField label="Units/Parent" type="number" value={u.unitsPerParent} onChange={(e) => handleUnitChange(idx, 'unitsPerParent', e.target.value)} />
                  <InputField label="Total Base Pcs" type="number" value={u.conversionToBase} onChange={(e) => handleUnitChange(idx, 'conversionToBase', e.target.value)} />
                  <InputField label="Unit Price (INR)" type="number" step="0.01" value={u.unitWholesalePrice} onChange={(e) => handleUnitChange(idx, 'unitWholesalePrice', e.target.value)} />
                </div>
              ))}
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setModalOpen(false)}>Cancel</Button>
            <Button type="submit">Save Product</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

// ==================== MODULE 3: BRANDS ====================
export function AdminBrandsPage() {
  const dispatch = useDispatch();
  const [brands, setBrands] = useState([]);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState({ name: '', code: '', manufacturer: '', description: '', logo: '/images/brand-classmate.svg' });

  const load = () => axiosClient.get('/catalog/brands?includeInactive=true').then(({ data }) => setBrands(data.data || []));
  useEffect(() => { load(); }, []);

  const handleSave = async (e) => {
    e.preventDefault();
    try {
      if (editing) await axiosClient.put(`/catalog/brands/${editing._id}`, form);
      else await axiosClient.post('/catalog/brands', form);
      setModalOpen(false);
      dispatch(pushToast({ type: 'success', title: 'Brand Saved' }));
      load();
    } catch (err) {
      dispatch(pushToast({ type: 'error', title: 'Error', message: err.message }));
    }
  };

  const handleDelete = async (id) => {
    try {
      await axiosClient.delete(`/catalog/brands/${id}`);
      load();
    } catch (err) {
      dispatch(pushToast({ type: 'error', title: 'Cannot Delete', message: err.message }));
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-lg font-extrabold text-slate-900">Brands Management</h1>
        <Button onClick={() => { setEditing(null); setForm({ name: '', code: '', manufacturer: '', description: '', logo: '/images/brand-classmate.svg' }); setModalOpen(true); }}>
          <Plus className="w-4 h-4" /> Add Brand
        </Button>
      </div>

      <Card className="p-4 overflow-x-auto">
        <table className="w-full text-xs text-left">
          <thead className="bg-slate-50 border-b">
            <tr>
              <th className="py-2.5 px-3">Brand</th>
              <th className="py-2.5 px-3">Code</th>
              <th className="py-2.5 px-3">Manufacturer</th>
              <th className="py-2.5 px-3">Description</th>
              <th className="py-2.5 px-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody>
            {brands.map((b) => (
              <tr key={b._id} className="border-b border-slate-100">
                <td className="py-2.5 px-3 font-bold text-slate-900">{b.name}</td>
                <td className="py-2.5 px-3 font-mono">{b.code}</td>
                <td className="py-2.5 px-3">{b.manufacturer}</td>
                <td className="py-2.5 px-3 text-slate-500">{b.description}</td>
                <td className="py-2.5 px-3 text-right space-x-1">
                  <Button size="xs" variant="outline" onClick={() => { setEditing(b); setForm(b); setModalOpen(true); }}><Edit2 className="w-3.5 h-3.5" /></Button>
                  <Button size="xs" variant="danger" onClick={() => handleDelete(b._id)}><Trash2 className="w-3.5 h-3.5" /></Button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title={editing ? 'Edit Brand' : 'Create Brand'}>
        <form onSubmit={handleSave} className="space-y-3">
          <InputField label="Brand Name *" required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
          <InputField label="Short Code *" required value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })} />
          <InputField label="Manufacturer" value={form.manufacturer} onChange={(e) => setForm({ ...form, manufacturer: e.target.value })} />
          <InputField label="Logo URL" value={form.logo} onChange={(e) => setForm({ ...form, logo: e.target.value })} />
          <InputField label="Description" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setModalOpen(false)}>Cancel</Button>
            <Button type="submit">Save Brand</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

// ==================== MODULE 4: CATEGORIES ====================
export function AdminCategoriesPage() {
  const dispatch = useDispatch();
  const [categories, setCategories] = useState([]);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState({ name: '', defaultHsnCode: '4820', defaultGstRate: 12, description: '', image: '/images/prod-notebook.svg' });

  const load = () => axiosClient.get('/catalog/categories?includeInactive=true').then(({ data }) => setCategories(data.data || []));
  useEffect(() => { load(); }, []);

  const handleSave = async (e) => {
    e.preventDefault();
    try {
      if (editing) await axiosClient.put(`/catalog/categories/${editing._id}`, form);
      else await axiosClient.post('/catalog/categories', form);
      setModalOpen(false);
      dispatch(pushToast({ type: 'success', title: 'Category Saved' }));
      load();
    } catch (err) {
      dispatch(pushToast({ type: 'error', title: 'Error', message: err.message }));
    }
  };

  const handleDelete = async (id) => {
    try {
      await axiosClient.delete(`/catalog/categories/${id}`);
      load();
    } catch (err) {
      dispatch(pushToast({ type: 'error', title: 'Cannot Delete', message: err.message }));
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-lg font-extrabold text-slate-900">Categories Management</h1>
        <Button onClick={() => { setEditing(null); setForm({ name: '', defaultHsnCode: '4820', defaultGstRate: 12, description: '', image: '/images/prod-notebook.svg' }); setModalOpen(true); }}>
          <Plus className="w-4 h-4" /> Add Category
        </Button>
      </div>

      <Card className="p-4 overflow-x-auto">
        <table className="w-full text-xs text-left">
          <thead className="bg-slate-50 border-b">
            <tr>
              <th className="py-2.5 px-3">Category</th>
              <th className="py-2.5 px-3">Slug</th>
              <th className="py-2.5 px-3">Default HSN</th>
              <th className="py-2.5 px-3">Default GST</th>
              <th className="py-2.5 px-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody>
            {categories.map((c) => (
              <tr key={c._id} className="border-b border-slate-100">
                <td className="py-2.5 px-3 font-bold text-slate-900">{c.name}</td>
                <td className="py-2.5 px-3 font-mono text-slate-500">{c.slug}</td>
                <td className="py-2.5 px-3 font-mono">{c.defaultHsnCode}</td>
                <td className="py-2.5 px-3">{c.defaultGstRate}%</td>
                <td className="py-2.5 px-3 text-right space-x-1">
                  <Button size="xs" variant="outline" onClick={() => { setEditing(c); setForm(c); setModalOpen(true); }}><Edit2 className="w-3.5 h-3.5" /></Button>
                  <Button size="xs" variant="danger" onClick={() => handleDelete(c._id)}><Trash2 className="w-3.5 h-3.5" /></Button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title={editing ? 'Edit Category' : 'Add Category'}>
        <form onSubmit={handleSave} className="space-y-3">
          <InputField label="Category Name *" required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
          <InputField label="Default HSN Code" value={form.defaultHsnCode} onChange={(e) => setForm({ ...form, defaultHsnCode: e.target.value })} />
          <InputField label="Default GST Rate (%)" type="number" value={form.defaultGstRate} onChange={(e) => setForm({ ...form, defaultGstRate: Number(e.target.value) })} />
          <InputField label="Image URL" value={form.image} onChange={(e) => setForm({ ...form, image: e.target.value })} />
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setModalOpen(false)}>Cancel</Button>
            <Button type="submit">Save Category</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
