import React, { useState, useEffect } from 'react';
import { AuthPage } from './components/AuthPage';
import { ChatPage } from './components/ChatPage';
import { PremiumPage } from './components/PremiumPage';
import { AdminPage } from './components/AdminPage';
import { OnboardingPage } from './components/OnboardingPage';
import { User, ViewState } from './types';
import { supabase } from './services/supabase';
import { Ban } from 'lucide-react';

const App: React.FC = () => {
  const [view, setView] = useState<ViewState>('login');
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    // 1. Initial Session Check
    supabase.auth.getSession().then(({ data: { session } }) => {
      if (session?.user) {
        fetchProfile(session.user);
        setupProfileListener(session.user.id);
      } else {
        setIsLoading(false);
      }
    });

    // 2. Listen for Auth Changes (Login/Logout)
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      if (session?.user) {
        fetchProfile(session.user);
        setupProfileListener(session.user.id);
      } else {
        setUser(null);
        setView('login');
        setIsLoading(false);
      }
    });

    return () => subscription.unsubscribe();
  }, []);

  // 3. Listen for Profile Changes (Real-time Approval/Ban)
  const setupProfileListener = (userId: string) => {
    const channel = supabase.channel(`public:profiles:${userId}`)
      .on(
        'postgres_changes',
        { 
          event: 'UPDATE', 
          schema: 'public', 
          table: 'profiles', 
          filter: `id=eq.${userId}` 
        },
        () => {
          // When DB updates (e.g. Admin approves payment), refresh local state immediately
          supabase.auth.getUser().then(({ data: { user: currentUser }}) => {
             if(currentUser) fetchProfile(currentUser, false); // Don't redirect on background update
          });
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  };

  const fetchProfile = async (authUser: any, shouldRedirect = true) => {
    try {
      const { data, error } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', authUser.id)
        .single();

      let paymentStatus = data?.payment_status || 'none';
      const isAdmin = data?.is_admin || false;
      const isBanned = data?.is_banned || false;
      const premiumExpiry = data?.premium_expiry_date;

      // --- STRICT EXPIRATION CHECK LOGIC ---
      if (paymentStatus === 'approved' && premiumExpiry) {
          const expiryDate = new Date(premiumExpiry);
          const now = new Date();
          
          // If the exact moment of expiry has passed
          if (expiryDate < now) {
              console.log("Subscription Expired. Downgrading access...");
              paymentStatus = 'expired';
              
              // Update Database immediately so they are marked as expired permanently
              // until they pay again.
              supabase.from('profiles')
                .update({ payment_status: 'expired' })
                .eq('id', authUser.id)
                .then(({ error }) => {
                   if(error) console.error("Failed to sync expiration to DB", error);
                });
          }
      }

      const newUser: User = {
          id: authUser.id,
          email: authUser.email || '',
          name: data?.full_name || authUser.user_metadata?.full_name || 'User',
          username: data?.username || authUser.user_metadata?.username || '',
          about: data?.about || '',
          themeColor: data?.theme_color,
          themeMode: data?.theme_mode,
          avatar: data?.avatar_url,
          preferences: data?.preferences,
          payment_status: paymentStatus,
          payment_proof_url: data?.payment_proof_url,
          premium_expiry_date: premiumExpiry,
          is_admin: isAdmin,
          is_banned: isBanned
      };

      setUser(newUser);

      if (shouldRedirect) {
          // --- ROUTING LOGIC ---
          if (isBanned) {
              setView('banned');
          } else if (isAdmin) {
              setView('admin');
          } else {
              // UPDATED LOGIC:
              // EVERYONE goes to Onboarding first to see the 4 Trust Pages.
              // The "Enter Secure Chat" button on the Onboarding page determines the next step.
              setView('onboarding');
          }
      }

    } catch (e) {
      console.error('Error fetching profile', e);
      // Fallback
      setUser({
          id: authUser.id,
          email: authUser.email || '',
          name: authUser.user_metadata?.full_name || 'User',
          username: authUser.user_metadata?.username || '',
          payment_status: 'none' 
      });
      // Fallback to onboarding if status unknown
      setView('onboarding');
    } finally {
      setIsLoading(false);
    }
  };

  const handleLogin = (loggedInUser: User) => {
    // Fetch full profile logic handles routing
    fetchProfile(loggedInUser);
  };

  const handleLogout = async () => {
    // 1. Force UI cleanup immediately
    setUser(null);
    setView('login');
    
    // 2. Perform backend cleanup
    try {
        await supabase.auth.signOut();
        localStorage.clear(); 
    } catch (e) {
        console.error("Logout error", e);
    }
  };

  const navigate = (newView: ViewState) => {
    setView(newView);
  };
  
  const handleRefreshProfile = () => {
      // Manual refresh button on Premium page
      supabase.auth.getUser().then(({ data: { user: currentUser }}) => {
          if(currentUser) fetchProfile(currentUser, false);
      });
  };

  const handleOnboardingComplete = () => {
      if (!user) return;
      
      // LOGIC: This runs when user clicks "Enter Secure Chat" on the last slide.
      // If Approved -> Chat Screen (The Sidebar/Home)
      // If Not -> Premium Page
      if (user.payment_status === 'approved') {
          setView('chat');
      } else {
          setView('premium');
      }
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-[#050b14] flex items-center justify-center">
        <div className="flex flex-col items-center gap-4">
          <div className="w-10 h-10 border-4 border-emerald-500/30 border-t-emerald-500 rounded-full animate-spin"></div>
          <p className="text-emerald-500/50 text-xs font-mono animate-pulse">VERIFYING ENCRYPTION KEYS...</p>
        </div>
      </div>
    );
  }

  // Banned View
  if (view === 'banned') {
      return (
          <div className="min-h-screen bg-[#050b14] flex items-center justify-center p-4">
              <div className="max-w-md w-full bg-[#0f172a] border border-red-500/20 rounded-2xl p-8 text-center shadow-2xl animate-slide-up">
                  <div className="w-20 h-20 bg-red-500/10 rounded-full flex items-center justify-center mx-auto mb-6">
                      <Ban size={40} className="text-red-500" />
                  </div>
                  <h1 className="text-2xl font-bold text-white mb-2">Account Suspended</h1>
                  <p className="text-slate-400 mb-8">
                      Your account has been suspended by the administrators for violating our terms of service. Access to chat and premium features has been revoked.
                  </p>
                  <button 
                      onClick={handleLogout}
                      className="w-full py-3 bg-white/5 hover:bg-white/10 border border-white/5 rounded-xl text-white font-bold transition-all"
                  >
                      Sign Out
                  </button>
              </div>
          </div>
      );
  }

  if (view === 'admin' && user) {
      return (
          <AdminPage 
             user={user} 
             onLogout={handleLogout}
             onNavigateChat={() => setView('chat')}
          />
      );
  }

  // Trust Building Flow - Now Mandatory for all users initially
  if (view === 'onboarding' && user) {
      return (
          <OnboardingPage onComplete={handleOnboardingComplete} />
      );
  }

  if (view === 'premium' && user) {
      return (
          <PremiumPage 
             user={user} 
             onLogout={handleLogout} 
             onRefreshProfile={handleRefreshProfile}
          />
      );
  }

  if (view === 'chat' && user) {
    return <ChatPage user={user} onLogout={handleLogout} onNavigateAdmin={() => setView('admin')} />;
  }

  return (
    <AuthPage 
      currentView={view} 
      onNavigate={navigate} 
      onLogin={handleLogin} 
    />
  );
};

export default App;