import React, { createContext, useContext, useEffect, useState } from 'react';
import { onAuthStateChanged, User } from 'firebase/auth';
import { doc, getDoc, setDoc } from 'firebase/firestore';
import { auth, db } from './firebase';

interface AuthContextType {
  user: User | null;
  role: string | null;
  loading: boolean;
}

const AuthContext = createContext<AuthContextType>({ user: null, role: null, loading: true });

export const useAuth = () => useContext(AuthContext);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [role, setRole] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // Safety timeout to ensure loading doesn't hang if Firebase takes too long to respond
    const safetyTimeout = setTimeout(() => {
      setLoading(false);
    }, 5000);

    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      clearTimeout(safetyTimeout);
      setUser(user);
      if (user) {
        try {
          // Check user role in Firestore
          const userDoc = await getDoc(doc(db, 'users', user.uid));
          const isAdminEmail = user.email?.toLowerCase() === 'shadmanalif486@gmail.com';
          
          if (userDoc.exists()) {
            const userData = userDoc.data();
            const currentRole = userData.role;
            // If it's the admin email but role is not admin, update it
            if (isAdminEmail && currentRole !== 'admin') {
              console.log('Fixing admin role in Firestore...');
              await setDoc(doc(db, 'users', user.uid), {
                email: user.email,
                role: 'admin'
              }, { merge: true });
              setRole('admin');
            } else {
              setRole(currentRole || (isAdminEmail ? 'admin' : 'user'));
            }
          } else {
            // Default role for new users
            const defaultRole = isAdminEmail ? 'admin' : 'user';
            console.log('Creating new user profile in Firestore with role:', defaultRole);
            await setDoc(doc(db, 'users', user.uid), {
              email: user.email,
              role: defaultRole,
              createdAt: new Date().toISOString()
            });
            setRole(defaultRole);
          }
        } catch (error) {
          console.error("Error fetching/setting user role:", error);
          // Fallback for the main admin even if Firestore fails
          if (user.email?.toLowerCase() === 'shadmanalif486@gmail.com') {
            setRole('admin');
          } else {
            setRole('user');
          }
        }
      } else {
        setRole(null);
      }
      setLoading(false);
    });

    return () => unsubscribe();
  }, []);

  return (
    <AuthContext.Provider value={{ user, role, loading }}>
      {children}
    </AuthContext.Provider>
  );
};
