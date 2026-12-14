import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import { Building2, ShieldCheck } from 'lucide-react';
import { registerDistributor } from '../../store/authSlice';
import { pushToast } from '../../store/uiSlice';
import { Button, Card, InputField, SelectField } from '../../components/ui/UiPrimitives';

export default function RegisterDistributorPage() {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const { loading } = useSelector((s) => s.auth);

  const [form, setForm] = useState({
    companyName: '',
    gstin: '',
    pan: '',
    businessType: 'Regional Distributor',
    contactPerson: '',
    email: '',
    phone: '',
    password: '',
    line1: '',
    line2: '',
    city: '',
    state: 'Maharashtra',
    pincode: '',
  });

  const handleChange = (k, v) => setForm((f) => ({ ...f, [k]: v }));

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      await dispatch(
        registerDistributor({
          name: form.contactPerson,
          contactPerson: form.contactPerson,
          email: form.email,
          phone: form.phone,
          password: form.password,
          companyName: form.companyName,
          gstin: form.gstin,
          pan: form.pan,
          businessType: form.businessType,
          billingAddress: {
            label: 'Head Office',
            line1: form.line1,
            line2: form.line2,
            city: form.city,
            state: form.state,
            pincode: form.pincode,
            contactName: form.contactPerson,
            contactPhone: form.phone,
            isDefault: true,
          },
        })
      ).unwrap();
      dispatch(
        pushToast({
          type: 'success',
          title: 'Application Submitted',
          message: 'Your distributor KYC is queued for RNT Logistic Admin approval.',
        })
      );
      navigate('/account');
    } catch (err) {
      dispatch(pushToast({ type: 'error', title: 'Registration Failed', message: err.message }));
    }
  };

  return (
    <div className="max-w-4xl mx-auto px-4 py-8">
      <Card className="p-6 sm:p-8">
        <div className="flex items-center gap-3 mb-6 border-b border-slate-100 pb-4">
          <div className="w-11 h-11 rounded-lg bg-blue-50 text-[#2874f0] flex items-center justify-center">
            <Building2 className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-xl font-extrabold text-slate-900">B2B Distributor Registration & KYC</h1>
            <p className="text-xs text-slate-500">
              Register your stationery business with RNT Logistic Private Limited. Orders unlock upon GSTIN verification.
            </p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <InputField
              label="Registered Company / Firm Name *"
              required
              value={form.companyName}
              onChange={(e) => handleChange('companyName', e.target.value)}
              placeholder="e.g., Shree Ganesh Stationery Distributors"
            />
            <InputField
              label="GSTIN (15-character) *"
              required
              value={form.gstin}
              onChange={(e) => handleChange('gstin', e.target.value.toUpperCase())}
              placeholder="27AABCS1429B1Z5"
            />
            <InputField
              label="PAN Number"
              value={form.pan}
              onChange={(e) => handleChange('pan', e.target.value.toUpperCase())}
              placeholder="AABCS1429B"
            />
            <SelectField
              label="Business Type"
              value={form.businessType}
              onChange={(e) => handleChange('businessType', e.target.value)}
            >
              <option>Regional Distributor</option>
              <option>Wholesaler</option>
              <option>Institutional Supplier</option>
              <option>Retail Chain</option>
            </SelectField>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-slate-100">
            <InputField
              label="Authorized Contact Person *"
              required
              value={form.contactPerson}
              onChange={(e) => handleChange('contactPerson', e.target.value)}
              placeholder="Full Name"
            />
            <InputField
              label="Mobile / WhatsApp Number *"
              required
              value={form.phone}
              onChange={(e) => handleChange('phone', e.target.value)}
              placeholder="+91 98XXXXXXXX"
            />
            <InputField
              label="Business Email *"
              type="email"
              required
              value={form.email}
              onChange={(e) => handleChange('email', e.target.value)}
              placeholder="procurement@firm.in"
            />
            <InputField
              label="Account Password *"
              type="password"
              required
              value={form.password}
              onChange={(e) => handleChange('password', e.target.value)}
              placeholder="Minimum 6 characters"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-slate-100">
            <InputField
              label="Billing Street Address *"
              required
              className="sm:col-span-2"
              value={form.line1}
              onChange={(e) => handleChange('line1', e.target.value)}
              placeholder="Shop / Gala / Warehouse No. & Street"
            />
            <InputField
              label="City *"
              required
              value={form.city}
              onChange={(e) => handleChange('city', e.target.value)}
            />
            <InputField
              label="State *"
              required
              value={form.state}
              onChange={(e) => handleChange('state', e.target.value)}
            />
            <InputField
              label="Pincode *"
              required
              value={form.pincode}
              onChange={(e) => handleChange('pincode', e.target.value)}
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4 pt-4 border-t border-slate-100">
            <span className="text-xs text-slate-500 flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-[#2874f0]" />
              Already registered? <Link to="/login" className="text-[#2874f0] font-bold hover:underline">Sign In</Link>
            </span>
            <Button type="submit" variant="orange" size="lg" disabled={loading}>
              {loading ? 'Submitting KYC...' : 'SUBMIT DISTRIBUTOR APPLICATION'}
            </Button>
          </div>
        </form>
      </Card>
    </div>
  );
}
