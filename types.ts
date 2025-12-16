
export interface UserPreferences {
  chat_wallpaper?: 'clean' | 'grid' | 'noise' | 'gradient';
  bubble_style?: 'glass' | 'solid' | 'minimal';
  font_size?: 'normal' | 'large';
}

export interface User {
  id: string;
  name: string;
  email: string;
  username?: string;
  avatar?: string;
  about?: string;
  themeColor?: 'emerald' | 'blue' | 'violet' | 'rose' | 'amber' | 'cyan' | 'indigo' | 'fuchsia' | 'lime' | 'orange';
  themeMode?: 'light' | 'midnight' | 'pure_black' | 'cosmic';
  preferences?: UserPreferences;
  last_seen?: string; 
  is_online?: boolean; 
  // Payment Fields
  payment_status?: 'none' | 'pending' | 'approved' | 'rejected' | 'expired';
  payment_proof_url?: string;
  premium_expiry_date?: string; // New field for expiration
  // Admin Fields
  is_admin?: boolean;
  is_banned?: boolean;
}

export interface Message {
  id: string;
  role: 'user' | 'model';
  text: string;
  timestamp: number;
  sender_id: string;
  receiver_id?: string;
  isThinking?: boolean;
  delivered_at?: string | null;
  read_at?: string | null;
  
  // New Features
  reply_to_id?: string | null;
  reactions?: Record<string, string>; // { "userId": "emoji" }
  
  // Frontend only: Used to render the parent message preview without fetching recursively
  replyTo?: {
    id: string;
    text: string;
    sender_name: string;
  };
}

export interface ChatSession {
  id: string;
  title: string;
  preview: string;
  updatedAt: number;
  messages: Message[];
  other_user?: User;
  unread_count?: number;
}

export interface UserSearchResult {
  id: string;
  full_name: string;
  username: string;
  avatar_url?: string;
  status?: 'pending' | 'accepted' | 'none' | 'sent' | 'self';
  is_online?: boolean;
  last_seen?: string;
}

export interface ContactRequest {
  id: string;
  user_id: string;
  contact_id: string;
  status: 'pending' | 'accepted' | 'rejected';
  sender?: UserSearchResult;
  created_at: string;
}

export type ViewState = 'login' | 'signup' | 'onboarding' | 'chat' | 'premium' | 'admin' | 'banned';

export interface AuthError {
  message: string;
}