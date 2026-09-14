import React, { useState, useRef } from 'react';
import { User, UserRole } from '../types';
import { Camera, Save, User as UserIcon } from 'lucide-react';

interface ProfileSettingsProps {
    user: User;
    onUpdateUser: (user: User) => Promise<void>;
    onClose?: () => void;
}

const ProfileSettings = ({ user, onUpdateUser, onClose }: ProfileSettingsProps) => {
    const [name, setName] = useState(user.name || '');
    const [phone, setPhone] = useState(user.phone || '');
    const [photoUrl, setPhotoUrl] = useState(user.photoUrl || '');
    const [loading, setLoading] = useState(false);
    const fileInputRef = useRef<HTMLInputElement>(null);

    const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (file) {
            if (file.size > 500000) { // 500KB limit
                alert("File is too large. Please choose an image under 500KB.");
                return;
            }
            const reader = new FileReader();
            reader.onloadend = () => {
                setPhotoUrl(reader.result as string);
            };
            reader.readAsDataURL(file);
        }
    };

    const handleSave = async () => {
        setLoading(true);
        try {
            await onUpdateUser({ ...user, name, phone, photoUrl });
        } catch (error) {
            console.error(error);
            alert("Failed to update profile");
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="bg-white text-gray-900 p-6 rounded-lg shadow-lg max-w-lg mx-auto animate-[fadeIn_0.3s]">
            {onClose && (
                <button onClick={onClose} className="mb-4 text-sm text-gray-500 hover:text-black font-bold flex items-center gap-1">
                    &larr; Back
                </button>
            )}
            
            <h2 className="text-2xl font-bold mb-6 flex items-center gap-2">
                <UserIcon className="text-gray-700"/> Profile Settings
            </h2>

            <div className="flex flex-col items-center mb-6">
                <div className="relative group cursor-pointer" onClick={() => fileInputRef.current?.click()}>
                    <div className="w-32 h-32 rounded-full overflow-hidden border-4 border-gray-100 shadow-md">
                        {photoUrl ? (
                            <img src={photoUrl} alt="Profile" className="w-full h-full object-cover" />
                        ) : (
                            <div className="w-full h-full bg-gray-200 flex items-center justify-center text-gray-400">
                                <UserIcon size={64} />
                            </div>
                        )}
                    </div>
                    <div className="absolute inset-0 bg-black bg-opacity-0 group-hover:bg-opacity-30 rounded-full flex items-center justify-center transition-all">
                        <Camera className="text-white opacity-0 group-hover:opacity-100" size={32} />
                    </div>
                </div>
                <p className="text-xs text-gray-500 mt-2">Click to change photo</p>
                <input 
                    type="file" 
                    ref={fileInputRef} 
                    className="hidden" 
                    accept="image/*" 
                    onChange={handleFileChange} 
                />
            </div>

            <div className="space-y-4">
                <div>
                    <label className="block text-sm font-bold text-gray-700 mb-1">Full Name</label>
                    <input 
                        className="w-full border border-gray-300 p-3 rounded-lg focus:border-yellow-500 focus:ring-1 focus:ring-yellow-500 outline-none transition" 
                        value={name} 
                        onChange={e => setName(e.target.value)} 
                        placeholder="Enter your full name"
                    />
                </div>
                
                <div>
                    <label className="block text-sm font-bold text-gray-700 mb-1">WhatsApp Number</label>
                    <input 
                        className="w-full border border-gray-300 p-3 rounded-lg focus:border-yellow-500 focus:ring-1 focus:ring-yellow-500 outline-none transition" 
                        value={phone} 
                        onChange={e => setPhone(e.target.value)} 
                        placeholder="Enter your WhatsApp number"
                    />
                </div>

                <div className="pt-4">
                    <button 
                        onClick={handleSave} 
                        disabled={loading}
                        className="bg-black text-white px-6 py-3 rounded-lg font-bold w-full hover:bg-gray-800 transition flex items-center justify-center gap-2 disabled:opacity-70"
                    >
                        {loading ? <div className="animate-spin rounded-full h-5 w-5 border-t-2 border-b-2 border-white"></div> : <Save size={20}/>}
                        Save Changes
                    </button>
                </div>
            </div>
        </div>
    );
};

export default ProfileSettings;
