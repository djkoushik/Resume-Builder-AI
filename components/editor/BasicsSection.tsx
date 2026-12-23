
import React from 'react';
import { Basics } from '../../types';
import Input from '../ui/Input';

interface BasicsSectionProps {
  basics: Basics;
  onUpdate: (basics: Basics) => void;
  /** Two columns and a quiet photo link, for the guided builder. */
  compact?: boolean;
}

const BasicsSection: React.FC<BasicsSectionProps> = ({ basics, onUpdate, compact = false }) => {
  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    onUpdate({ ...basics, [e.target.name]: e.target.value });
  };
  
  const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const reader = new FileReader();
      reader.onload = (event) => {
        if(event.target && typeof event.target.result === 'string') {
          onUpdate({ ...basics, photo: event.target.result });
        }
      };
      reader.readAsDataURL(e.target.files[0]);
    }
  };

  if (compact) {
    return (
      <div>
        <div className="grid grid-cols-1 sm:grid-cols-2 sm:gap-x-4">
          <Input label="Full Name" id="name" name="name" value={basics.name} onChange={handleChange} />
          <Input label="Headline / Job Title" id="headline" name="headline" value={basics.headline} onChange={handleChange} />
          <Input label="Email" id="email" name="email" type="email" value={basics.email} onChange={handleChange} />
          <Input label="Phone" id="phone" name="phone" type="tel" value={basics.phone} onChange={handleChange} />
          <Input label="Location" id="location" name="location" value={basics.location} onChange={handleChange} />
          <Input label="Website" id="website" name="website" type="url" value={basics.website} onChange={handleChange} />
        </div>
        <div className="flex items-center gap-3">
          <label
            htmlFor="photo"
            className="cursor-pointer text-sm font-medium text-blue-600 hover:text-blue-700 dark:text-blue-400 dark:hover:text-blue-300 border border-gray-300 dark:border-gray-600 rounded-full px-3 py-1 focus-within:ring-2 focus-within:ring-blue-500"
          >
            {basics.photo ? 'Change photo' : 'Add a photo (optional)'}
            <input id="photo" name="photo" type="file" accept="image/*" onChange={handlePhotoUpload} className="sr-only" />
          </label>
          {basics.photo && <img src={basics.photo} alt="Profile" className="w-10 h-10 rounded-full object-cover" />}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <Input label="Full Name" id="name" name="name" value={basics.name} onChange={handleChange} />
      <Input label="Headline / Job Title" id="headline" name="headline" value={basics.headline} onChange={handleChange} />
      <Input label="Email" id="email" name="email" type="email" value={basics.email} onChange={handleChange} />
      <Input label="Phone" id="phone" name="phone" type="tel" value={basics.phone} onChange={handleChange} />
      <Input label="Website" id="website" name="website" type="url" value={basics.website} onChange={handleChange} />
      <Input label="Location" id="location" name="location" value={basics.location} onChange={handleChange} />
      <Input label="Photo" id="photo" name="photo" type="file" accept="image/*" onChange={handlePhotoUpload} />
       {basics.photo && <img src={basics.photo} alt="Profile" className="w-24 h-24 rounded-full object-cover mx-auto" />}
    </div>
  );
};

export default BasicsSection;
