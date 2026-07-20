import { createContext, useContext, useEffect, useState } from 'react';
import { 
  onAuthStateChanged, 
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signOut,
  signInWithPopup,
  GoogleAuthProvider,
  sendEmailVerification,
  updateProfile
} from 'firebase/auth';
import { auth } from '../firebase/config';
import { db } from '../firebase/config';
import { collection, addDoc, serverTimestamp } from 'firebase/firestore';
import toast from 'react-hot-toast';

const AuthContext = createContext();

export const useAuth = () => useContext(AuthContext);

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loginAttempts, setLoginAttempts] = useState(0);
  const [blockedUntil, setBlockedUntil] = useState(null);

  // Listen for auth state changes
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
      setLoading(false);
    });
    return unsubscribe;
  }, []);

  // Register with email & password
  const register = async (email, password, displayName) => {
    try {
      const userCredential = await createUserWithEmailAndPassword(auth, email, password);
      
      // Update profile with display name
      await updateProfile(userCredential.user, { displayName });
      
      // Send email verification
      await sendEmailVerification(userCredential.user);
      
      toast.success('Registrasi berhasil! Cek email untuk verifikasi.');
      return userCredential.user;
    } catch (error) {
      toast.error(error.message);
      throw error;
    }
  };

  // Login with email & password
  const login = async (email, password) => {
    try {
      // Check if user is blocked
      if (blockedUntil && new Date() < blockedUntil) {
        const waitMinutes = Math.ceil((blockedUntil - new Date()) / 60000);
        toast.error(`Terlalu banyak percobaan. Coba lagi setelah ${waitMinutes} menit`);
        throw new Error('Too many attempts');
      }
      
      const userCredential = await signInWithEmailAndPassword(auth, email, password);
      
      // Reset attempts if success
      setLoginAttempts(0);
      setBlockedUntil(null);
      
      // Check if email is verified
      if (!userCredential.user.emailVerified) {
        await sendEmailVerification(userCredential.user);
        toast.error('Email belum diverifikasi! Cek email Anda.');
        throw new Error('Email not verified');
      }
      
      toast.success('Login berhasil!');
      return userCredential.user;
    } catch (error) {
      // Track failed attempts
      if (error.code === 'auth/invalid-credential' || error.code === 'auth/user-not-found') {
        const newAttempts = loginAttempts + 1;
        setLoginAttempts(newAttempts);
        
        // If >5 failed attempts, block for 5 minutes
        if (newAttempts >= 5) {
          const blockTime = new Date(Date.now() + 5 * 60000);
          setBlockedUntil(blockTime);
          
          // Save alert to Firestore
          try {
            await addDoc(collection(db, 'alerts'), {
              email,
              reason: `Brute force attempt: ${newAttempts} failed login attempts`,
              severity: 'high',
              timestamp: serverTimestamp(),
              read: false
            });
            toast.error('Terlalu banyak percobaan! Coba lagi setelah 5 menit');
          } catch (logError) {
            console.error('Gagal mencatat alert:', logError);
          }
        } else {
          toast.error(`Login gagal! Sisa percobaan: ${5 - newAttempts}`);
        }
      } else {
        toast.error(error.message);
      }
      throw error;
    }
  };

  // Login with Google
  const loginWithGoogle = async () => {
    try {
      const provider = new GoogleAuthProvider();
      const result = await signInWithPopup(auth, provider);
      toast.success('Login dengan Google berhasil!');
      return result.user;
    } catch (error) {
      toast.error('Gagal login dengan Google');
      throw error;
    }
  };

  // Logout
  const logout = async () => {
    try {
      await signOut(auth);
      toast.success('Logout berhasil!');
    } catch (error) {
      toast.error('Gagal logout');
      throw error;
    }
  };

  const value = { 
    user, 
    loading, 
    loginAttempts,
    blockedUntil,
    register, 
    login, 
    loginWithGoogle, 
    logout 
  };

  return (
    <AuthContext.Provider value={value}>
      {!loading && children}
    </AuthContext.Provider>
  );
};